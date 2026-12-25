import { prisma } from "@/shared/db";

export async function settleEscrowCommissions(): Promise<number> {
  const now = new Date();
  const readyRows =
    (typeof prisma.affiliateCommissionLog.findMany === "function"
      ? await prisma.affiliateCommissionLog.findMany({
          where: {
            status: "ESCROW",
            escrowUntil: { lte: now },
          },
          select: {
            id: true,
            referrerId: true,
            invoiceId: true,
            planSlug: true,
            commissionAmount: true,
            currency: true,
          },
        })
      : null) || [];

  if (readyRows.length === 0) {
    const fallback = await prisma.affiliateCommissionLog.updateMany({
      where: {
        status: "ESCROW",
        escrowUntil: { lte: now },
      },
      data: {
        status: "CLEARED",
        clearedAt: now,
      },
    });
    return fallback?.count || 0;
  }

  const runSettle = async (tx: typeof prisma) => {
    const result = await tx.affiliateCommissionLog.updateMany({
      where: {
        id: { in: readyRows.map((r) => r.id) },
        status: "ESCROW",
      },
      data: {
        status: "CLEARED",
        clearedAt: now,
      },
    });

    if (result.count > 0 && typeof tx.creatorLedgerEntry?.createMany === "function") {
      await tx.creatorLedgerEntry.createMany({
        data: readyRows.map((row) => ({
          userId: row.referrerId,
          type: "CREDIT",
          sourceType: "AFFILIATE",
          sourceId: row.id,
          amount: row.commissionAmount,
          currency: (row.currency || "SAR").toUpperCase(),
          description: `عمولة إحالة محررة (${row.planSlug})`,
          idempotencyKey: `affiliate:${row.id}`,
        })),
        skipDuplicates: true,
      });
    }

    return result.count;
  };

  return typeof (prisma as { $transaction?: unknown }).$transaction === "function"
    ? prisma.$transaction((tx) => runSettle(tx as typeof prisma))
    : runSettle(prisma);
}
