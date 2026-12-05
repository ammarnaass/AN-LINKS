import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/features/admin/server/admin.guard";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { prisma } from "@/shared/db";
import { sendTransactionalEmail } from "@/shared/lib/mailer";
import { createUnsubscribeSignature, escapeHtml } from "@/shared/lib/html-escape";

export async function GET(req: NextRequest) {
  try {
    const guard = await requireAdminSession();
    if (!guard.authorized) return guard.response;

    const url = req?.url ? new URL(req.url) : null;
    const rawPage = Number(url?.searchParams.get("page") || 1);
    const rawLimit = Number(url?.searchParams.get("limit") || 50);
    const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
    const limit = Number.isFinite(rawLimit) && rawLimit >= 1 ? Math.min(200, Math.floor(rawLimit)) : 50;
    const skip = (page - 1) * limit;

    const [totalSubscribers, activeSubscribers, totalBroadcasts, sentBroadcasts, subscribers, broadcasts] =
      await Promise.all([
        prisma.creatorSubscriber.count(),
        prisma.creatorSubscriber.count({ where: { status: "ACTIVE" } }),
        prisma.newsletterBroadcast.count(),
        prisma.newsletterBroadcast.count({ where: { status: "SENT" } }),
        prisma.creatorSubscriber.findMany({
          skip,
          take: limit,
          orderBy: { createdAt: "desc" },
        }),
        prisma.newsletterBroadcast.findMany({
          take: 20,
          orderBy: { createdAt: "desc" },
        }),
      ]);

    const deliveryRate =
      totalBroadcasts > 0 ? Math.round((sentBroadcasts / totalBroadcasts) * 100) : 100;

    return NextResponse.json({
      success: true,
      stats: {
        totalSubscribers,
        activeSubscribers,
        totalBroadcasts,
        deliveryRate,
      },
      pagination: {
        page,
        limit,
        totalSubscribers,
        hasMore: skip + subscribers.length < totalSubscribers,
      },
      subscribers,
      broadcasts,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "فشل جلب بيانات النشرة البريدية للمنصة";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  try {
    const guard = await requireAdminSession();
    if (!guard.authorized) return guard.response;
    const limited = await enforceRateLimitAsync(req, "admin_newsletter", { maxAttempts: 15, windowMs: 60 * 1000 }, guard.user.id);
    if (limited) return limited;

    const body = await req.json().catch(() => ({}));
    const { action } = body;

    if (action === "broadcast") {
      const { subject, content, targetAudience = "ALL_SUBSCRIBERS", resumeBroadcastId } = body;
      if (!subject || !subject.trim() || !content || !content.trim()) {
        return NextResponse.json(
          { success: false, error: "عنوان الحملة ومحتواها مطلوبان" },
          { status: 400 }
        );
      }

      const rawEmails =
        targetAudience === "ALL_USERS"
          ? (
              await prisma.user.findMany({
                where: { isSuspended: false, newsletterOptOut: false },
                select: { email: true },
              })
            ).map((u) => u.email)
          : (
              await prisma.creatorSubscriber.findMany({
                where: { status: "ACTIVE" },
                select: { email: true },
              })
            ).map((s) => s.email);

      const allRecipients = Array.from(
        new Set(rawEmails.map((e) => e.trim().toLowerCase()).filter(Boolean))
      ).sort();

      let resumeAfter: string | null = null;
      let existingSent = 0;
      if (typeof resumeBroadcastId === "string" && resumeBroadcastId.trim()) {
        const prior = await prisma.newsletterBroadcast.findUnique({ where: { id: resumeBroadcastId.trim() } });
        if (prior && prior.creatorId === guard.user.id && prior.status === "PARTIAL") {
          resumeAfter = prior.lastCursor || null;
          existingSent = prior.sentCount || 0;
        }
      }
      const recipients = resumeAfter ? allRecipients.filter((e) => e > resumeAfter!) : allRecipients;

      if (recipients.length === 0) {
        return NextResponse.json(
          { success: false, error: "لا يوجد مستلمون نشطون لهذه الفئة حالياً" },
          { status: 400 }
        );
      }

      const cleanSubject = subject.trim();
      const cleanContent = content.trim();
      const bodyHtml = cleanContent
        .split("\n")
        .filter((l: string) => l.trim().length > 0)
        .map((p: string) => `<p style="margin:0 0 14px 0;line-height:1.8;">${escapeHtml(p)}</p>`)
        .join("");

      const baseUrl = (process.env.NEXTAUTH_URL || "").replace(/\/$/, "");
      const startedAt = Date.now();
      let deliveredCount = 0;
      let timedOutPartial = false;
      let lastProcessedEmail: string | null = resumeAfter;

      for (let i = 0; i < recipients.length; i += 20) {
        if (Date.now() - startedAt > 7500) {
          timedOutPartial = true;
          break;
        }
        const batch = recipients.slice(i, i + 20);
        const results = await Promise.allSettled(
          batch.map((to) => {
            const sig = createUnsubscribeSignature("platform", to);
            const unsubUrl = `${baseUrl}/api/newsletter/unsubscribe?email=${encodeURIComponent(to)}&sig=${encodeURIComponent(sig)}`;
            const html = `<div dir="rtl" style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:28px;background:#0f172a;color:#f8fafc;border-radius:16px;"><h2 style="color:#4edea3;margin-top:0;">${escapeHtml(cleanSubject)}</h2>${bodyHtml}<hr style="border-color:#1e293b;margin:24px 0;"/><p style="font-size:11px;color:#64748b;">رسالة من منصة AN LINKS. <a href="${unsubUrl}" style="color:#4edea3;">إلغاء الاشتراك</a></p></div>`;
            return sendTransactionalEmail({
              to,
              subject: cleanSubject,
              html,
              text: `${cleanContent}\n\nلإلغاء الاشتراك: ${unsubUrl}`,
              headers: { "List-Unsubscribe": `<${unsubUrl}>` },
            });
          })
        );
        deliveredCount += results.filter(
          (r) => r.status === "fulfilled" && r.value?.sent
        ).length;
        lastProcessedEmail = batch[batch.length - 1];
      }

      const totalDelivered = existingSent + deliveredCount;
      const finalStatus = timedOutPartial ? "PARTIAL" : totalDelivered > 0 ? "SENT" : "FAILED";
      const broadcast = resumeAfter && resumeBroadcastId
        ? await prisma.newsletterBroadcast.update({
            where: { id: resumeBroadcastId },
            data: {
              sentCount: totalDelivered,
              totalRecipients: allRecipients.length,
              lastCursor: timedOutPartial ? lastProcessedEmail : null,
              status: finalStatus,
            },
          })
        : await prisma.newsletterBroadcast.create({
            data: {
              creatorId: guard.user.id,
              subject: cleanSubject,
              content: cleanContent,
              sentCount: totalDelivered,
              totalRecipients: allRecipients.length,
              lastCursor: timedOutPartial ? lastProcessedEmail : null,
              status: finalStatus,
            },
          });

      return NextResponse.json({
        success: deliveredCount > 0 || existingSent > 0,
        partial: timedOutPartial,
        message:
          totalDelivered > 0
            ? timedOutPartial
              ? `تم إرسال دفعة (${deliveredCount}) وبقيت قائمة للاستئناف عبر ${broadcast.id}`
              : `تم إرسال الحملة البريدية بنجاح إلى ${totalDelivered} مستلم`
            : "تعذر إرسال الحملة البريدية عبر مزود البريد",
        broadcast,
      });
    }

    if (action === "delete-subscriber") {
      const { subscriberId } = body;
      if (!subscriberId) {
        return NextResponse.json(
          { success: false, error: "معرّف المشترك مطلوب" },
          { status: 400 }
        );
      }

      await prisma.creatorSubscriber.delete({
        where: { id: subscriberId },
      });

      return NextResponse.json({
        success: true,
        message: "تم حذف المشترك من المنظومة بنجاح",
      });
    }

    if (action === "toggle-status") {
      const { subscriberId, currentStatus } = body;
      if (!subscriberId) {
        return NextResponse.json(
          { success: false, error: "معرّف المشترك مطلوب" },
          { status: 400 }
        );
      }

      const nextStatus = currentStatus === "ACTIVE" ? "UNSUBSCRIBED" : "ACTIVE";
      const updated = await prisma.creatorSubscriber.update({
        where: { id: subscriberId },
        data: { status: nextStatus },
      });

      return NextResponse.json({
        success: true,
        message: `تم تحديث حالة المشترك إلى ${nextStatus === "ACTIVE" ? "نشط" : "ملغى"}`,
        subscriber: updated,
      });
    }

    return NextResponse.json(
      { success: false, error: "الإجراء المطلوب غير صالح" },
      { status: 400 }
    );
  } catch (error) {
    const msg = error instanceof Error ? error.message : "فشل تنفيذ العملية الإدارية";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
