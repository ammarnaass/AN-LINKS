import { prisma } from "@/shared/db";
import { sendTransactionalEmail } from "@/shared/lib/mailer";
import { createUnsubscribeSignature } from "@/shared/lib/html-escape";
import { buildBroadcastHtml } from "@/features/newsletter/server/broadcast-html";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import { getMailerStrings, resolveMailLocale } from "@/shared/i18n/utils/mailer-i18n";

const BROADCAST_DEADLINE_MS = 7500;
const BATCH_SIZE = 20;

export interface DispatchBroadcastParams {
  creatorId: string;
  creatorName: string;
  creatorSlug: string;
  baseUrl: string;
  subject: string;
  content: string;
  resumeBroadcastId?: string;
  locale?: Locale | string | null;
}

export async function dispatchCreatorNewsletterBroadcast(params: DispatchBroadcastParams) {
  const { creatorId, creatorName, creatorSlug, baseUrl, subject, content, resumeBroadcastId } = params;

  let resumeAfter: string | null = null;
  let existingSent = 0;
  let isResuming = false;
  if (resumeBroadcastId) {
    const prior = await prisma.newsletterBroadcast.findUnique({ where: { id: resumeBroadcastId } });
    if (prior && prior.creatorId === creatorId && prior.status === "PARTIAL") {
      resumeAfter = prior.lastCursor || null;
      existingSent = prior.sentCount || 0;
      isResuming = true;
    }
  }

  const totalRecipients = await prisma.creatorSubscriber.count({
    where: { creatorId, status: "ACTIVE" },
  });

  if (totalRecipients === 0 && !isResuming) {
    return { status: 400, body: { success: false, error: "لا يوجد مشتركون نشطون في قائمتك البريدية لإرسال الحملة إليهم" } };
  }

  const startedAt = Date.now();
  let timedOutPartial = false;
  let incompleteDueToError = false;
  let failedCount = 0;
  let lastProcessedEmail: string | null = resumeAfter;
  let cursorEmail: string | null = resumeAfter;
  let sentCount = 0;
  let processedBatches = 0;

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
              creatorId,
              status: "ACTIVE",
              ...(cursorEmail ? { email: { gt: cursorEmail } } : {}),
            },
            orderBy: { email: "asc" },
            take: BATCH_SIZE,
            select: { email: true, preferredLocale: true },
          });

    if (batch.length === 0) {
      if (processedBatches === 0) {
        if (isResuming && resumeBroadcastId) {
          const finalized = await prisma.newsletterBroadcast.update({
            where: { id: resumeBroadcastId },
            data: { status: "SENT", lastCursor: null, sentAt: new Date() },
          });
          return {
            status: 200,
            body: {
              success: true,
              completed: true,
              partial: false,
              message: `تم إكمال الحملة بنجاح (${existingSent} مشترك)`,
              broadcast: finalized,
            },
          };
        }
        return { status: 400, body: { success: false, error: "لا يوجد مشتركون نشطون في قائمتك البريدية لإرسال الحملة إليهم" } };
      }
      break;
    }

    processedBatches += 1;
    for (const sub of batch) {
      if (Date.now() - startedAt >= BROADCAST_DEADLINE_MS) {
        timedOutPartial = true;
        break;
      }

      const subLocale = resolveMailLocale((sub as { preferredLocale?: string | null }).preferredLocale || params.locale);
      const subCopy = getMailerStrings(subLocale);
      const sig = createUnsubscribeSignature(creatorId, sub.email);
      const unsubscribeUrl = `${baseUrl}/api/bio/${encodeURIComponent(creatorSlug)}/unsubscribe?email=${encodeURIComponent(sub.email)}&sig=${encodeURIComponent(sig)}`;
      const html = buildBroadcastHtml({ creatorName, subject, content, isTest: false, unsubscribeUrl, locale: subLocale });

      try {
        const emailRes = await sendTransactionalEmail({
          to: sub.email,
          subject,
          html,
          text: `${content}\n\n${subCopy.unsubscribe}: ${unsubscribeUrl}`,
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
    if (batch.length < BATCH_SIZE) break;
  }

  const totalSent = existingSent + sentCount;
  const isPartial = timedOutPartial || (incompleteDueToError && totalSent > 0);
  const finalStatus = isPartial ? "PARTIAL" : totalSent > 0 && !incompleteDueToError ? "SENT" : "FAILED";
  const record = isResuming && resumeBroadcastId
    ? await prisma.newsletterBroadcast.update({
        where: { id: resumeBroadcastId },
        data: { sentCount: totalSent, totalRecipients, lastCursor: isPartial ? lastProcessedEmail : null, status: finalStatus },
      })
    : await prisma.newsletterBroadcast.create({
        data: { creatorId, subject, content, sentCount: totalSent, totalRecipients, lastCursor: isPartial ? lastProcessedEmail : null, status: finalStatus },
      });

  const message = timedOutPartial
    ? `تم إرسال الدفعة الأولى (${totalSent}/${totalRecipients} مشترك) بأمان قبل مهلة الخادم.`
    : isPartial
      ? `تم إرسال (${totalSent}/${totalRecipients} مشترك) وتوقف الإرسال مؤقتاً بسبب تعذر التسليم لأحد المستلمين. يمكنك استئناف الحملة.`
      : finalStatus === "SENT"
        ? `تم إرسال الحملة بنجاح إلى ${totalSent} مشترك`
        : "تعذر إرسال الحملة البريدية عبر مزود البريد";

  return {
    status: 200,
    body: {
      success: sentCount > 0 || existingSent > 0,
      partial: isPartial,
      completed: finalStatus === "SENT",
      failedCount,
      message,
      broadcast: record,
    },
  };
}
