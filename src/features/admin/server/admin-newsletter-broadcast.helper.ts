import { prisma } from "@/shared/db";
import { sendTransactionalEmail } from "@/shared/lib/mailer";
import { createUnsubscribeSignature, escapeHtml } from "@/shared/lib/html-escape";

const BROADCAST_DEADLINE_MS = 7500;
const BATCH_SIZE = 20;

export interface AdminBroadcastParams {
  adminUserId: string;
  subject: string;
  content: string;
  targetAudience?: string;
  resumeBroadcastId?: string;
}

async function fetchRecipientPage(
  audience: string,
  cursorEmail: string | null
): Promise<Array<{ email: string }>> {
  if (audience === "ALL_USERS") {
    return prisma.user.findMany({
      where: {
        isSuspended: false,
        newsletterOptOut: false,
        ...(cursorEmail ? { email: { gt: cursorEmail } } : {}),
      },
      orderBy: { email: "asc" },
      take: BATCH_SIZE,
      select: { email: true },
    });
  }
  return prisma.creatorSubscriber.findMany({
    where: {
      status: "ACTIVE",
      ...(cursorEmail ? { email: { gt: cursorEmail } } : {}),
    },
    orderBy: { email: "asc" },
    take: BATCH_SIZE,
    select: { email: true },
  });
}

async function countAudienceRecipients(audience: string): Promise<number | null> {
  if (audience === "ALL_USERS") {
    if (typeof prisma.user?.count !== "function") return null;
    const count = await prisma.user.count({ where: { isSuspended: false, newsletterOptOut: false } });
    return typeof count === "number" ? count : null;
  }
  if (typeof prisma.creatorSubscriber?.count !== "function") return null;
  const count = await prisma.creatorSubscriber.count({ where: { status: "ACTIVE" } });
  return typeof count === "number" ? count : null;
}

export async function dispatchAdminNewsletterBroadcast(params: AdminBroadcastParams) {
  const cleanSubject = params.subject.trim();
  const cleanContent = params.content.trim();
  const requestedAudience = params.targetAudience === "ALL_USERS" ? "ALL_USERS" : "ALL_SUBSCRIBERS";
  const resumeId = typeof params.resumeBroadcastId === "string" ? params.resumeBroadcastId.trim() : "";

  let resumeAfter: string | null = null;
  let existingSent = 0;
  let isResuming = false;
  let effectiveAudience = requestedAudience;

  if (resumeId && typeof prisma.newsletterBroadcast?.findUnique === "function") {
    const prior = await prisma.newsletterBroadcast.findUnique({ where: { id: resumeId } });
    if (prior && prior.status === "PARTIAL") {
      resumeAfter = prior.lastCursor || null;
      existingSent = prior.sentCount || 0;
      isResuming = true;
      if (prior.targetAudience === "ALL_USERS" || prior.targetAudience === "ALL_SUBSCRIBERS") {
        effectiveAudience = prior.targetAudience;
      }
    }
  }

  const bodyHtml = cleanContent
    .split("\n")
    .filter((l) => l.trim().length > 0)
    .map((p) => `<p style="margin:0 0 14px 0;line-height:1.8;">${escapeHtml(p)}</p>`)
    .join("");
  const baseUrl = (process.env.NEXTAUTH_URL || "").replace(/\/$/, "");

  const startedAt = Date.now();
  let deliveredCount = 0;
  let failedCount = 0;
  let timedOutPartial = false;
  let incompleteDueToError = false;
  let lastProcessedEmail: string | null = resumeAfter;
  let dbCursor: string | null = resumeAfter;
  let processedPages = 0;
  const seenEmails = new Set<string>();

  while (true) {
    if (Date.now() - startedAt >= BROADCAST_DEADLINE_MS) {
      timedOutPartial = true;
      break;
    }

    const rawBatch = await fetchRecipientPage(effectiveAudience, dbCursor);
    if (!rawBatch || rawBatch.length === 0) {
      if (processedPages === 0) {
        if (isResuming && resumeId) {
          const finalized = await prisma.newsletterBroadcast.update({
            where: { id: resumeId },
            data: { status: "SENT", lastCursor: null, targetAudience: effectiveAudience, sentAt: new Date() },
          });
          return {
            status: 200,
            body: {
              success: true,
              partial: false,
              completed: true,
              message: `تم إكمال الحملة بنجاح (${existingSent} مستلم)`,
              broadcast: finalized,
            },
          };
        }
        return {
          status: 400,
          body: { success: false, error: "لا يوجد مستلمون نشطون لهذه الفئة حالياً" },
        };
      }
      break;
    }

    processedPages += 1;
    for (const row of rawBatch) {
      const to = (row.email || "").trim().toLowerCase();
      if (!to || seenEmails.has(to)) continue;
      if (resumeAfter && to <= resumeAfter) continue;
      seenEmails.add(to);

      if (Date.now() - startedAt >= BROADCAST_DEADLINE_MS) {
        timedOutPartial = true;
        break;
      }

      const sig = createUnsubscribeSignature("platform", to);
      const unsubUrl = `${baseUrl}/api/newsletter/unsubscribe?email=${encodeURIComponent(to)}&sig=${encodeURIComponent(sig)}`;
      const html = `<div dir="rtl" style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:28px;background:#0f172a;color:#f8fafc;border-radius:16px;"><h2 style="color:#4edea3;margin-top:0;">${escapeHtml(cleanSubject)}</h2>${bodyHtml}<hr style="border-color:#1e293b;margin:24px 0;"/><p style="font-size:11px;color:#64748b;">رسالة من منصة AN LINKS. <a href="${unsubUrl}" style="color:#4edea3;">إلغاء الاشتراك</a></p></div>`;

      try {
        const res = await sendTransactionalEmail({
          to,
          subject: cleanSubject,
          html,
          text: `${cleanContent}\n\nلإلغاء الاشتراك: ${unsubUrl}`,
          headers: { "List-Unsubscribe": `<${unsubUrl}>` },
        });
        if (!res?.sent) {
          failedCount += 1;
          incompleteDueToError = true;
          break;
        }
        deliveredCount += 1;
        lastProcessedEmail = to;
      } catch {
        failedCount += 1;
        incompleteDueToError = true;
        break;
      }
    }

    if (timedOutPartial || incompleteDueToError) break;
    dbCursor = rawBatch[rawBatch.length - 1]?.email?.trim().toLowerCase() || dbCursor;
    if (rawBatch.length < BATCH_SIZE) break;
  }

  const totalDelivered = existingSent + deliveredCount;
  const counted = await countAudienceRecipients(effectiveAudience);
  const totalRecipients = counted !== null ? Math.max(counted, totalDelivered) : totalDelivered;
  const isPartial = timedOutPartial || (incompleteDueToError && totalDelivered > 0);
  const finalStatus = isPartial ? "PARTIAL" : totalDelivered > 0 && !incompleteDueToError ? "SENT" : "FAILED";

  const broadcast =
    isResuming && resumeId
      ? await prisma.newsletterBroadcast.update({
          where: { id: resumeId },
          data: {
            sentCount: totalDelivered,
            totalRecipients,
            targetAudience: effectiveAudience,
            lastCursor: isPartial ? lastProcessedEmail : null,
            status: finalStatus,
          },
        })
      : await prisma.newsletterBroadcast.create({
          data: {
            creatorId: params.adminUserId,
            subject: cleanSubject,
            content: cleanContent,
            sentCount: totalDelivered,
            totalRecipients,
            targetAudience: effectiveAudience,
            lastCursor: isPartial ? lastProcessedEmail : null,
            status: finalStatus,
          },
        });

  return {
    status: 200,
    body: {
      success: deliveredCount > 0 || existingSent > 0,
      partial: isPartial,
      completed: finalStatus === "SENT",
      failedCount,
      message:
        totalDelivered > 0
          ? isPartial
            ? `تم إرسال دفعة (${deliveredCount}) وبقيت قائمة للاستئناف عبر ${broadcast.id}`
            : `تم إرسال الحملة البريدية بنجاح إلى ${totalDelivered} مستلم`
          : "تعذر إرسال الحملة البريدية عبر مزود البريد",
      broadcast,
    },
  };
}
