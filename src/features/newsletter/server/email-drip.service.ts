import { prisma } from "@/shared/db";
import { sendTransactionalEmail } from "@/shared/lib/mailer";
import { createUnsubscribeSignature, escapeHtml } from "@/shared/lib/html-escape";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import { getDirection } from "@/shared/i18n/utils/direction";
import { getMailerStrings, resolveMailLocale } from "@/shared/i18n/utils/mailer-i18n";

export {
  listCreatorDripSteps,
  createDripStep,
  deleteDripStep,
  processAllCreatorsAbandonedRecovery,
} from "./email-drip-crud.helper";

const SERVERLESS_DEADLINE_MS = 8000;

function isDuplicateClaimError(err: unknown): boolean {
  const code = (err as { code?: string } | null)?.code;
  if (code === "P2002") return true;
  return err instanceof Error && /unique constraint/i.test(err.message);
}

/** Dispatches eligible scheduled drip emails to active subscribers who have not yet received that step. */
export async function processPendingDripSequences(locale: Locale | string = "ar") {
  const defaultLocale = resolveMailLocale(locale);
  const startedAt = Date.now();
  const steps = await prisma.emailDripStep.findMany({
    where: { isActive: true },
    include: {
      creator: { select: { username: true, preferredLocale: true, profile: { select: { displayName: true } } } },
    },
  });

  let sentCount = 0;
  let timedOut = false;

  for (const step of steps) {
    if (Date.now() - startedAt >= SERVERLESS_DEADLINE_MS) {
      timedOut = true;
      break;
    }
    const thresholdDate = new Date(Date.now() - step.delayDays * 24 * 60 * 60 * 1000);
    const eligibleSubscribers = await prisma.creatorSubscriber.findMany({
      where: {
        creatorId: step.creatorId,
        status: "ACTIVE",
        createdAt: { lte: thresholdDate },
        dripLogs: { none: { stepId: step.id } },
      },
      take: 50,
    });

    const senderName = step.creator?.profile?.displayName || step.creator?.username || "AN LINKS";
    const safeBody = escapeHtml(step.body).replace(/\n/g, "<br/>");
    const appBaseUrl = (process.env.NEXTAUTH_URL || process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/$/, "");
    const creatorSlug = step.creator?.username || step.creatorId;

    for (const sub of eligibleSubscribers) {
      if (Date.now() - startedAt >= SERVERLESS_DEADLINE_MS) {
        timedOut = true;
        break;
      }
      try {
        await prisma.emailDripDispatchLog.create({ data: { stepId: step.id, subscriberId: sub.id } });
      } catch (claimErr) {
        if (!isDuplicateClaimError(claimErr)) console.error("Failed drip claim:", step.id, sub.id, claimErr);
        continue;
      }

      const sig = createUnsubscribeSignature(step.creatorId, sub.email);
      const unsubUrl = `${appBaseUrl}/api/bio/${encodeURIComponent(creatorSlug)}/unsubscribe?email=${encodeURIComponent(sub.email)}&sig=${encodeURIComponent(sig)}`;
      const subLocale = resolveMailLocale(
        (sub as { preferredLocale?: string | null }).preferredLocale ||
          (step.creator as { preferredLocale?: string | null } | undefined)?.preferredLocale ||
          defaultLocale
      );
      const copy = getMailerStrings(subLocale);
      const html = `
        <div dir="${getDirection(subLocale)}" lang="${subLocale}" style="font-family: sans-serif; line-height: 1.7; color: #1e293b;">
          <p>${safeBody}</p>
          <p style="margin-top: 20px; font-size: 13px; color: #64748b;">${copy.dripRegards(senderName)}</p>
          <p style="margin-top: 12px; font-size: 11px; color: #94a3b8;"><a href="${escapeHtml(unsubUrl)}">${escapeHtml(copy.unsubscribe)}</a></p>
        </div>
      `;
      try {
        const emailRes = await sendTransactionalEmail({
          to: sub.email,
          subject: step.subject,
          html,
          headers: appBaseUrl ? { "List-Unsubscribe": `<${unsubUrl}>` } : undefined,
        });
        if (emailRes && emailRes.sent === false) throw new Error(emailRes.error || "DRIP_EMAIL_SEND_FAILED");
        sentCount += 1;
      } catch (err) {
        console.error("Failed drip dispatch:", step.id, sub.id, err);
        await prisma.emailDripDispatchLog
          .deleteMany({ where: { stepId: step.id, subscriberId: sub.id } })
          .catch((delErr) => console.error("Failed drip claim rollback:", step.id, sub.id, delErr));
      }
    }
    if (timedOut) break;
  }

  return { stepsEvaluated: steps.length, sentCount, timedOut };
}
