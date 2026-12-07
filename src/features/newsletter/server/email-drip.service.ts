import { prisma } from "@/shared/db";
import { sendTransactionalEmail } from "@/shared/lib/mailer";
import { createUnsubscribeSignature, escapeHtml } from "@/shared/lib/html-escape";
import { processAbandonedCheckoutsRecovery } from "@/features/products/server/checkout-recovery.service";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import { getDirection } from "@/shared/i18n/utils/direction";
import { getMailerStrings, resolveMailLocale } from "@/shared/i18n/utils/mailer-i18n";

export async function listCreatorDripSteps(creatorId: string) {
  return prisma.emailDripStep.findMany({
    where: { creatorId },
    orderBy: [{ delayDays: "asc" }, { createdAt: "asc" }],
  });
}

export async function createDripStep(params: {
  creatorId: string;
  delayDays: number;
  subject: string;
  body: string;
}) {
  const delayDays = Math.max(1, Math.min(365, Math.floor(Number(params.delayDays) || 1)));
  const subject = params.subject.trim();
  const body = params.body.trim();
  if (subject.length < 3 || body.length < 5) {
    throw new Error("عنوان ومحتوى رسالة التسلسل مطلوبان");
  }

  return prisma.emailDripStep.create({
    data: { creatorId: params.creatorId, delayDays, subject, body, isActive: true },
  });
}

export async function deleteDripStep(creatorId: string, stepId: string) {
  const existing = await prisma.emailDripStep.findFirst({
    where: { id: stepId, creatorId },
  });
  if (!existing) throw new Error("خطوة التسلسل غير موجودة");
  return prisma.emailDripStep.delete({ where: { id: stepId } });
}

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
        await prisma.emailDripDispatchLog.create({
          data: { stepId: step.id, subscriberId: sub.id },
        });
      } catch (claimErr) {
        if (!isDuplicateClaimError(claimErr)) {
          console.error("Failed drip claim:", step.id, sub.id, claimErr);
        }
        continue;
      }

      const sig = createUnsubscribeSignature(step.creatorId, sub.email);
      const unsubUrl = `${appBaseUrl}/api/bio/${encodeURIComponent(creatorSlug)}/unsubscribe?email=${encodeURIComponent(sub.email)}&sig=${encodeURIComponent(sig)}`;
      const subLocale = resolveMailLocale(
        (sub as { preferredLocale?: string | null }).preferredLocale ||
          (step.creator as { preferredLocale?: string | null } | undefined)?.preferredLocale ||
          defaultLocale
      );
      const mailDir = getDirection(subLocale);
      const copy = getMailerStrings(subLocale);
      const html = `
        <div dir="${mailDir}" lang="${subLocale}" style="font-family: sans-serif; line-height: 1.7; color: #1e293b;">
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
        if (emailRes && emailRes.sent === false) {
          throw new Error(emailRes.error || "DRIP_EMAIL_SEND_FAILED");
        }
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

/** Runs abandoned checkout recovery automatically across creators who have eligible pending orders. */
export async function processAllCreatorsAbandonedRecovery() {
  const startedAt = Date.now();
  const deadlineAt = startedAt + SERVERLESS_DEADLINE_MS;
  const minAge = new Date(Date.now() - 30 * 60 * 1000);
  const maxAge = new Date(Date.now() - 72 * 60 * 60 * 1000);

  const creatorIdsRows = await prisma.digitalOrder.findMany({
    where: {
      status: "PENDING",
      isSandbox: false,
      recoverySentAt: null,
      createdAt: { lte: minAge, gte: maxAge },
    },
    select: { creatorId: true },
    distinct: ["creatorId"],
    take: 25,
  });

  if (creatorIdsRows.length === 0) {
    return { creatorsProcessed: 0, totalRecovered: 0 };
  }

  const creators = await prisma.user.findMany({
    where: { id: { in: creatorIdsRows.map((r) => r.creatorId) } },
    select: { id: true, username: true, preferredLocale: true, profile: { select: { whatsappAlertsEnabled: true } } },
  });

  let totalRecovered = 0;
  let creatorsProcessed = 0;
  for (const c of creators) {
    if (Date.now() >= deadlineAt) break;
    const res = await processAbandonedCheckoutsRecovery({
      creatorId: c.id,
      creatorUsername: c.username,
      whatsappEnabled: Boolean(c.profile?.whatsappAlertsEnabled),
      deadlineAt,
      locale: (c as { preferredLocale?: string | null }).preferredLocale,
    });
    totalRecovered += res.sentCount;
    creatorsProcessed += 1;
  }

  return { creatorsProcessed, totalRecovered };
}
