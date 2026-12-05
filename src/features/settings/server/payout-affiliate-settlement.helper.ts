import { normalizeCommissionToSar } from "@/features/affiliate/server/creator-affiliate-conversion.helper";

interface SettlementTxClient {
  affiliateCommissionLog?: {
    findMany?: (args: unknown) => Promise<Array<{ id: string; commissionAmount: number; currency?: string | null }>>;
    updateMany?: (args: unknown) => Promise<unknown>;
  };
  affiliateConversion?: {
    findMany?: (args: unknown) => Promise<Array<{ id: string; commissionAmount: number; currency?: string | null }>>;
    updateMany?: (args: unknown) => Promise<unknown>;
  };
}

/**
 * Settles platform AffiliateCommissionLog rows (to PAID) and creator AffiliateConversion rows
 * (to PAID_OUT) FIFO up to the transferred payout SAR amount inside a transaction.
 */
export async function settleAffiliateRowsOnPayoutTx(
  tx: unknown,
  params: { userId: string; amount: number; payoutRef?: string | null }
): Promise<void> {
  const client = tx as SettlementTxClient;
  let remaining = params.amount;
  const now = new Date();

  if (typeof client.affiliateCommissionLog?.findMany === "function") {
    const clearedLogs = await client.affiliateCommissionLog.findMany({
      where: { referrerId: params.userId, status: "CLEARED" },
      orderBy: { createdAt: "asc" },
      select: { id: true, commissionAmount: true, currency: true },
    });
    const settledIds: string[] = [];
    for (const entry of clearedLogs) {
      const sarAmount = await normalizeCommissionToSar(
        Number(entry.commissionAmount) || 0,
        entry.currency || "SAR"
      );
      if (sarAmount <= remaining + 0.001) {
        settledIds.push(entry.id);
        remaining = Math.round((remaining - sarAmount) * 100) / 100;
      } else {
        break;
      }
    }
    if (settledIds.length > 0 && typeof client.affiliateCommissionLog.updateMany === "function") {
      await client.affiliateCommissionLog.updateMany({
        where: { id: { in: settledIds } },
        data: { status: "PAID", paidAt: now },
      });
    }
  }

  if (typeof client.affiliateConversion?.findMany === "function") {
    const approvedConvs = await client.affiliateConversion.findMany({
      where: { link: { affiliateUserId: params.userId }, status: { in: ["APPROVED", "CLEARED"] } },
      orderBy: { createdAt: "asc" },
      select: { id: true, commissionAmount: true, currency: true },
    });
    const settledConvIds: string[] = [];
    for (const conv of approvedConvs) {
      const sarAmount = await normalizeCommissionToSar(
        Number(conv.commissionAmount) || 0,
        conv.currency || "SAR"
      );
      if (sarAmount <= remaining + 0.001) {
        settledConvIds.push(conv.id);
        remaining = Math.round((remaining - sarAmount) * 100) / 100;
      } else {
        break;
      }
    }
    if (settledConvIds.length > 0 && typeof client.affiliateConversion.updateMany === "function") {
      await client.affiliateConversion.updateMany({
        where: { id: { in: settledConvIds } },
        data: {
          status: "PAID_OUT",
          ...(params.payoutRef ? { sariePayoutRef: params.payoutRef } : {}),
        },
      });
    }
  }
}
