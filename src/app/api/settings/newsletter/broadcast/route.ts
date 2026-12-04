import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { prisma } from "@/shared/db";
import { sendTransactionalEmail } from "@/shared/lib/mailer";
import { createUnsubscribeSignature, escapeHtml } from "@/shared/lib/html-escape";

function buildBroadcastHtml(options: {
  creatorName: string;
  subject: string;
  content: string;
  isTest?: boolean;
  unsubscribeUrl?: string;
}): string {
  const formattedContent = options.content
    .split("\n")
    .filter((line) => line.trim().length > 0)
    .map((p) => `<p style="margin: 0 0 16px 0; line-height: 1.8; color: #cbd5e1;">${escapeHtml(p)}</p>`)
    .join("");

  const safeCreatorName = escapeHtml(options.creatorName);
  const safeSubject = escapeHtml(options.subject);
  const unsubHtml = options.unsubscribeUrl
    ? `<p style="margin: 8px 0 0 0;"><a href="${escapeHtml(options.unsubscribeUrl)}" style="color: #94a3b8; text-decoration: underline;">إلغاء الاشتراك</a></p>`
    : "";

  return `
    <div dir="rtl" style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 28px; background: #0f172a; color: #f8fafc; border-radius: 16px; border: 1px solid #334155;">
      ${options.isTest ? '<div style="background: #eab308; color: #000; padding: 6px 12px; border-radius: 6px; font-weight: bold; font-size: 11px; margin-bottom: 16px; display: inline-block;">⚠️ رسالة تجريبية مسبقة للمعاينة</div>' : ""}
      <div style="border-bottom: 1px solid #1e293b; padding-bottom: 16px; margin-bottom: 24px;">
        <h3 style="margin: 0; color: #4edea3; font-size: 16px;">نشرة ${safeCreatorName}</h3>
        <h1 style="margin: 8px 0 0 0; font-size: 20px; color: #ffffff;">${safeSubject}</h1>
      </div>
      <div style="font-size: 14px;">
        ${formattedContent}
      </div>
      <div style="margin-top: 32px; padding-top: 16px; border-top: 1px solid #1e293b; font-size: 11px; color: #64748b; text-align: center;">
        وصلتك هذه الرسالة لاشتراكك في النشرة البريدية لـ ${safeCreatorName} عبر منصة AN LINKS.
        ${unsubHtml}
      </div>
    </div>
  `;
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
    }

    const broadcasts = await prisma.newsletterBroadcast.findMany({
      where: { creatorId: session.user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return NextResponse.json({ success: true, broadcasts });
  } catch (error) {
    console.error("Fetch broadcasts error:", error);
    return NextResponse.json({ success: false, error: "فشل جلب سجل الحملات" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const subject = typeof body.subject === "string" ? body.subject.trim() : "";
    const content = typeof body.content === "string" ? body.content.trim() : "";
    const testOnly = Boolean(body.testOnly);
    const resumeBroadcastId = typeof body.resumeBroadcastId === "string" ? body.resumeBroadcastId.trim() : "";

    if (!subject) {
      return NextResponse.json({ success: false, error: "عنوان الرسالة مطلوب" }, { status: 400 });
    }
    if (!content) {
      return NextResponse.json({ success: false, error: "محتوى الرسالة مطلوب" }, { status: 400 });
    }

    const creator = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { email: true, username: true, profile: { select: { displayName: true } } },
    });
    const creatorName = creator?.profile?.displayName || creator?.username || "صانع المحتوى";

    if (testOnly) {
      const recipient = creator?.email || session.user.email;
      if (!recipient) {
        return NextResponse.json({ success: false, error: "لم يتم العثور على بريد لحسابك لإرسال التجربة" }, { status: 400 });
      }

      const html = buildBroadcastHtml({ creatorName, subject, content, isTest: true });
      await sendTransactionalEmail({
        to: recipient,
        subject: `[تجربة] ${subject}`,
        html,
        text: content,
      });

      return NextResponse.json({
        success: true,
        message: `تم إرسال نسخة تجريبية إلى بريدك (${recipient}) بنجاح`,
      });
    }

    const subscribersAll = await prisma.creatorSubscriber.findMany({
      where: { creatorId: session.user.id, status: "ACTIVE" },
      orderBy: { email: "asc" },
      select: { email: true },
    });

    let resumeAfter: string | null = null;
    let existingSent = 0;
    if (resumeBroadcastId) {
      const prior = await prisma.newsletterBroadcast.findUnique({ where: { id: resumeBroadcastId } });
      if (prior && prior.creatorId === session.user.id && prior.status === "PARTIAL") {
        resumeAfter = prior.lastCursor || null;
        existingSent = prior.sentCount || 0;
      }
    }
    const subscribers = resumeAfter
      ? subscribersAll.filter((s) => s.email.toLowerCase() > resumeAfter!)
      : subscribersAll;

    if (subscribers.length === 0) {
      return NextResponse.json(
        { success: false, error: "لا يوجد مشتركون نشطون في قائمتك البريدية لإرسال الحملة إليهم" },
        { status: 400 }
      );
    }

    const baseUrl = (process.env.NEXTAUTH_URL || request.nextUrl.origin || "").replace(/\/$/, "");
    const creatorSlug = creator?.username || session.user.id;
    const startedAt = Date.now();
    let timedOutPartial = false;
    let lastProcessedEmail: string | null = resumeAfter;

    // Send emails in bounded parallel batches with deadline guard and per-recipient signed unsubscribe links
    let sentCount = 0;
    for (let i = 0; i < subscribers.length; i += 20) {
      if (Date.now() - startedAt > 7500) {
        timedOutPartial = true;
        break;
      }
      const batch = subscribers.slice(i, i + 20);
      const results = await Promise.allSettled(
        batch.map((sub) => {
          const sig = createUnsubscribeSignature(session.user.id, sub.email);
          const unsubscribeUrl = `${baseUrl}/api/bio/${encodeURIComponent(creatorSlug)}/unsubscribe?email=${encodeURIComponent(sub.email)}&sig=${encodeURIComponent(sig)}`;
          const html = buildBroadcastHtml({
            creatorName,
            subject,
            content,
            isTest: false,
            unsubscribeUrl,
          });
          return sendTransactionalEmail({
            to: sub.email,
            subject,
            html,
            text: `${content}\n\nلإلغاء الاشتراك: ${unsubscribeUrl}`,
            headers: { "List-Unsubscribe": `<${unsubscribeUrl}>` },
          });
        })
      );
      sentCount += results.filter((r) => r.status === "fulfilled" && r.value?.sent).length;
      lastProcessedEmail = batch[batch.length - 1].email.toLowerCase();
    }

    const totalSent = existingSent + sentCount;
    const finalStatus = timedOutPartial ? "PARTIAL" : totalSent > 0 ? "SENT" : "FAILED";
    const record = resumeAfter && resumeBroadcastId
      ? await prisma.newsletterBroadcast.update({
          where: { id: resumeBroadcastId },
          data: {
            sentCount: totalSent,
            totalRecipients: subscribersAll.length,
            lastCursor: timedOutPartial ? lastProcessedEmail : null,
            status: finalStatus,
          },
        })
      : await prisma.newsletterBroadcast.create({
          data: {
            creatorId: session.user.id,
            subject,
            content,
            sentCount: totalSent,
            totalRecipients: subscribersAll.length,
            lastCursor: timedOutPartial ? lastProcessedEmail : null,
            status: finalStatus,
          },
        });

    return NextResponse.json({
      success: sentCount > 0 || existingSent > 0,
      partial: timedOutPartial,
      message: timedOutPartial
        ? `تم إرسال الدفعة الأولى (${totalSent}/${subscribersAll.length} مشترك) بأمان قبل مهلة الخادم.`
        : `تم إرسال الحملة بنجاح إلى ${totalSent} مشترك`,
      broadcast: record,
    });
  } catch (error) {
    console.error("Broadcast dispatch error:", error);
    return NextResponse.json({ success: false, error: "فشل إرسال الحملة البريدية" }, { status: 500 });
  }
}
