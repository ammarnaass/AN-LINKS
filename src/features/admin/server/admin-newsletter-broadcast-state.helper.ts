import { prisma } from "@/shared/db";
import { countBroadcastAudienceRecipients } from "./admin-newsletter-recipients.helper";

export type BroadcastAudienceType = "ALL_USERS" | "ALL_SUBSCRIBERS";

/** Load prior partial broadcast cursor & audience metadata when resuming a split dispatch. */
export async function resolvePriorPartialBroadcast(params: {
  resumeBroadcastId?: string;
  requestedAudience: BroadcastAudienceType;
}) {
  const resumeId = typeof params.resumeBroadcastId === "string" ? params.resumeBroadcastId.trim() : "";
  let resumeAfter: string | null = null;
  let existingSent = 0;
  let isResuming = false;
  let effectiveAudience: BroadcastAudienceType = params.requestedAudience;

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

  return { resumeId, resumeAfter, existingSent, isResuming, effectiveAudience };
}

/** Persist and format broadcast completion/partial-cursor state after dispatch loop exits. */
export async function persistBroadcastDispatchResult(params: {
  adminUserId: string;
  cleanSubject: string;
  cleanContent: string;
  effectiveAudience: BroadcastAudienceType;
  isResuming: boolean;
  resumeId: string;
  existingSent: number;
  deliveredCount: number;
  failedCount: number;
  timedOutPartial: boolean;
  incompleteDueToError: boolean;
  lastProcessedEmail: string | null;
}) {
  const totalDelivered = params.existingSent + params.deliveredCount;
  const counted = await countBroadcastAudienceRecipients(params.effectiveAudience);
  const totalRecipients = counted !== null ? Math.max(counted, totalDelivered) : totalDelivered;
  const isPartial = params.timedOutPartial || (params.incompleteDueToError && totalDelivered > 0);
  const finalStatus = isPartial ? "PARTIAL" : totalDelivered > 0 && !params.incompleteDueToError ? "SENT" : "FAILED";

  const broadcast =
    params.isResuming && params.resumeId
      ? await prisma.newsletterBroadcast.update({
          where: { id: params.resumeId },
          data: {
            sentCount: totalDelivered,
            totalRecipients,
            targetAudience: params.effectiveAudience,
            lastCursor: isPartial ? params.lastProcessedEmail : null,
            status: finalStatus,
          },
        })
      : await prisma.newsletterBroadcast.create({
          data: {
            creatorId: params.adminUserId,
            subject: params.cleanSubject,
            content: params.cleanContent,
            sentCount: totalDelivered,
            totalRecipients,
            targetAudience: params.effectiveAudience,
            lastCursor: isPartial ? params.lastProcessedEmail : null,
            status: finalStatus,
          },
        });

  return {
    status: 200,
    body: {
      success: params.deliveredCount > 0 || params.existingSent > 0,
      partial: isPartial,
      completed: finalStatus === "SENT",
      failedCount: params.failedCount,
      message:
        totalDelivered > 0
          ? isPartial
            ? `تم إرسال دفعة (${params.deliveredCount}) وبقيت قائمة للاستئناف عبر ${broadcast.id}`
            : `تم إرسال الحملة البريدية بنجاح إلى ${totalDelivered} مستلم`
          : "تعذر إرسال الحملة البريدية عبر مزود البريد",
      broadcast,
    },
  };
}
