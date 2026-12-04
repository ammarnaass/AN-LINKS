import { prisma } from "@/shared/db";
import { sendTransactionalEmail } from "@/shared/lib/mailer";
import { createUnsubscribeSignature, escapeHtml } from "@/shared/lib/html-escape";
import { processAbandonedCheckoutsRecovery } from "@/features/products/server/checkout-recovery.service";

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

/** Dispatches eligible scheduled drip emails to active subscribers who have not yet received that step. */
export async function processPendingDripSequences() {
  const steps = await prisma.emailDripStep.findMany({
    where: { isActive: true },
    include: {
      creator: { select: { username: true, profile: { select: { displayName: true } } } },
    },
  });

  let sentCount = 0;

  for (const step of steps) {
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
      const sig = createUnsubscribeSignature(step.creatorId, sub.email);
      const unsubUrl = `${appBaseUrl}/api/bio/${encodeURIComponent(creatorSlug)}/unsubscribe?email=${encodeURIComponent(sub.email)}&sig=${encodeURIComponent(sig)}`;
      const html = `
        <div dir="rtl" style="font-family: sans-serif; line-height: 1.7; color: #1e293b;">
          <p>${safeBody}</p>
          <p style="margin-top: 20px; font-size: 13px; color: #64748b;">مع تحيات، ${escapeHtml(senderName)}</p>
          <p style="margin-top: 12px; font-size: 11px; color: #94a3b8;"><a href="${escapeHtml(unsubUrl)}">إلغاء الاشتراك</a></p>
        </div>
      `;
      try {
        await sendTransactionalEmail({
          to: sub.email,
          subject: step.subject,
          html,
          headers: appBaseUrl ? { "List-Unsubscribe": `<${unsubUrl}>` } : undefined,
        });
        await prisma.emailDripDispatchLog.create({
          data: { stepId: step.id, subscriberId: sub.id },
        });
        sentCount += 1;
      } catch (err) {
        console.error("Failed drip dispatch:", step.id, sub.id, err);
      }
    }
  }

  return { stepsEvaluated: steps.length, sentCount };
}

/** Runs abandoned checkout recovery automatically across creators who have eligible pending orders. */
export async function processAllCreatorsAbandonedRecovery() {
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
    select: { id: true, username: true, profile: { select: { whatsappAlertsEnabled: true } } },
  });

  let totalRecovered = 0;
  for (const c of creators) {
    const res = await processAbandonedCheckoutsRecovery({
      creatorId: c.id,
      creatorUsername: c.username,
      whatsappEnabled: Boolean(c.profile?.whatsappAlertsEnabled),
    });
    totalRecovered += res.sentCount;
  }

  return { creatorsProcessed: creators.length, totalRecovered };
}
