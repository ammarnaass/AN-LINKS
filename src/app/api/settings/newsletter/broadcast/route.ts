import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { prisma } from "@/shared/db";
import { sendTransactionalEmail } from "@/shared/lib/mailer";
import { createUnsubscribeSignature } from "@/shared/lib/html-escape";
import { buildBroadcastHtml } from "@/features/newsletter/server/broadcast-html";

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

    let resumeAfter: string | null = null;
    let existingSent = 0;
    let isResuming = false;
    if (resumeBroadcastId) {
      const prior = await prisma.newsletterBroadcast.findUnique({ where: { id: resumeBroadcastId } });
      if (prior && prior.creatorId === session.user.id && prior.status === "PARTIAL") {
        resumeAfter = prior.lastCursor || null;
        existingSent = prior.sentCount || 0;
        isResuming = true;
      }
    }

    const totalRecipients = await prisma.creatorSubscriber.count({
      where: { creatorId: session.user.id, status: "ACTIVE" },
    });

    if (totalRecipients === 0 && !isResuming) {
      return NextResponse.json(
        { success: false, error: "لا يوجد مشتركون نشطون في قائمتك البريدية لإرسال الحملة إليهم" },
        { status: 400 }
      );
    }

    const baseUrl = (process.env.NEXTAUTH_URL || request.nextUrl.origin || "").replace(/\/$/, "");
    const creatorSlug = creator?.username || session.user.id;
    const startedAt = Date.now();
    const BROADCAST_DEADLINE_MS = 7500;
    const batchSize = 20;
    let timedOutPartial = false;
    let incompleteDueToError = false;
    let failedCount = 0;
    let lastProcessedEmail: string | null = resumeAfter;
    let cursorEmail: string | null = resumeAfter;
    let sentCount = 0;
    let processedBatches = 0;

    // Paginate via DB cursor and dispatch sequentially with pre-send deadline guard to prevent duplicates
    while (true) {
      if (Date.now() - startedAt >= BROADCAST_DEADLINE_MS) {
        timedOutPartial = true;
        break;
      }

      const batch =
        totalRecipients === 0
          ? []
          : await prisma.creatorSubscriber.findMany({
              where: {
                creatorId: session.user.id,
                status: "ACTIVE",
                ...(cursorEmail ? { email: { gt: cursorEmail } } : {}),
              },
              orderBy: { email: "asc" },
              take: batchSize,
              select: { email: true },
            });

      if (batch.length === 0) {
        if (processedBatches === 0) {
          if (isResuming && resumeBroadcastId) {
            const finalized = await prisma.newsletterBroadcast.update({
              where: { id: resumeBroadcastId },
              data: { status: "SENT", lastCursor: null, sentAt: new Date() },
            });
            return NextResponse.json({
              success: true,
              completed: true,
              partial: false,
              message: `تم إكمال الحملة بنجاح (${existingSent} مشترك)`,
              broadcast: finalized,
            });
          }
          return NextResponse.json(
            { success: false, error: "لا يوجد مشتركون نشطون في قائمتك البريدية لإرسال الحملة إليهم" },
            { status: 400 }
          );
        }
        break;
      }

      processedBatches += 1;
      for (const sub of batch) {
        if (Date.now() - startedAt >= BROADCAST_DEADLINE_MS) {
          timedOutPartial = true;
          break;
        }

        const sig = createUnsubscribeSignature(session.user.id, sub.email);
        const unsubscribeUrl = `${baseUrl}/api/bio/${encodeURIComponent(creatorSlug)}/unsubscribe?email=${encodeURIComponent(sub.email)}&sig=${encodeURIComponent(sig)}`;
        const html = buildBroadcastHtml({
          creatorName,
          subject,
          content,
          isTest: false,
          unsubscribeUrl,
        });

        try {
          const emailRes = await sendTransactionalEmail({
            to: sub.email,
            subject,
            html,
            text: `${content}\n\nلإلغاء الاشتراك: ${unsubscribeUrl}`,
            headers: { "List-Unsubscribe": `<${unsubscribeUrl}>` },
          });
          if (!emailRes?.sent) {
            failedCount += 1;
            incompleteDueToError = true;
            break;
          }
          sentCount += 1;
          lastProcessedEmail = sub.email;
        } catch {
          failedCount += 1;
          incompleteDueToError = true;
          break;
        }
      }

      if (timedOutPartial || incompleteDueToError) break;

      cursorEmail = lastProcessedEmail;
      if (batch.length < batchSize) break;
    }

    const totalSent = existingSent + sentCount;
    const isPartial = timedOutPartial || (incompleteDueToError && totalSent > 0);
    const finalStatus = isPartial ? "PARTIAL" : totalSent > 0 && !incompleteDueToError ? "SENT" : "FAILED";
    const record = isResuming && resumeBroadcastId
      ? await prisma.newsletterBroadcast.update({
          where: { id: resumeBroadcastId },
          data: {
            sentCount: totalSent,
            totalRecipients,
            lastCursor: isPartial ? lastProcessedEmail : null,
            status: finalStatus,
          },
        })
      : await prisma.newsletterBroadcast.create({
          data: {
            creatorId: session.user.id,
            subject,
            content,
            sentCount: totalSent,
            totalRecipients,
            lastCursor: isPartial ? lastProcessedEmail : null,
            status: finalStatus,
          },
        });

    const message = timedOutPartial
      ? `تم إرسال الدفعة الأولى (${totalSent}/${totalRecipients} مشترك) بأمان قبل مهلة الخادم.`
      : isPartial
        ? `تم إرسال (${totalSent}/${totalRecipients} مشترك) وتوقف الإرسال مؤقتاً بسبب تعذر التسليم لأحد المستلمين. يمكنك استئناف الحملة.`
        : finalStatus === "SENT"
          ? `تم إرسال الحملة بنجاح إلى ${totalSent} مشترك`
          : "تعذر إرسال الحملة البريدية عبر مزود البريد";

    return NextResponse.json({
      success: sentCount > 0 || existingSent > 0,
      partial: isPartial,
      completed: finalStatus === "SENT",
      failedCount,
      message,
      broadcast: record,
    });
  } catch (error) {
    console.error("Broadcast dispatch error:", error);
    return NextResponse.json({ success: false, error: "فشل إرسال الحملة البريدية" }, { status: 500 });
  }
}
