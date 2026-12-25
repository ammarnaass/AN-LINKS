import { prisma } from "@/shared/db";
import { processAbandonedCheckoutsRecovery } from "@/features/products/server";

const SERVERLESS_DEADLINE_MS = 8000;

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
  const existing = await prisma.emailDripStep.findFirst({ where: { id: stepId, creatorId } });
  if (!existing) throw new Error("خطوة التسلسل غير موجودة");
  return prisma.emailDripStep.delete({ where: { id: stepId } });
}

/** Runs abandoned checkout recovery automatically across creators who have eligible pending orders. */
export async function processAllCreatorsAbandonedRecovery() {
  const startedAt = Date.now();
  const deadlineAt = startedAt + SERVERLESS_DEADLINE_MS;
  const minAge = new Date(Date.now() - 30 * 60 * 1000);
  const maxAge = new Date(Date.now() - 72 * 60 * 60 * 1000);

  const creatorIdsRows = await prisma.digitalOrder.findMany({
    where: { status: "PENDING", isSandbox: false, recoverySentAt: null, createdAt: { lte: minAge, gte: maxAge } },
    select: { creatorId: true },
    distinct: ["creatorId"],
    take: 25,
  });

  if (creatorIdsRows.length === 0) return { creatorsProcessed: 0, totalRecovered: 0 };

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
