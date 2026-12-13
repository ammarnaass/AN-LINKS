import { prisma } from "@/shared/db";
import { sendTransactionalEmail } from "@/shared/lib/mailer";
import { escapeHtml } from "@/shared/lib/html-escape";
import {
  BROADCAST_BATCH_SIZE,
  buildAdminBroadcastEmailContent,
  countBroadcastAudienceRecipients,
  fetchBroadcastRecipientPage,
} from "./admin-newsletter-recipients.helper";

const BROADCAST_DEADLINE_MS = 7500;

export interface AdminBroadcastParams {
  adminUserId: string;
  subject: string;
  content: string;
  targetAudience?: string;
  resumeBroadcastId?: string;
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

    const rawBatch = await fetchBroadcastRecipientPage(effectiveAudience, dbCursor);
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

      const { unsubUrl, html } = buildAdminBroadcastEmailContent({
        cleanSubject,
        bodyHtml,
        recipientEmail: to,
        baseUrl,
      });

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
    if (rawBatch.length < BROADCAST_BATCH_SIZE) break;
  }

  const totalDelivered = existingSent + deliveredCount;
  const counted = await countBroadcastAudienceRecipients(effectiveAudience);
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
