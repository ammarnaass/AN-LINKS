import type { Prisma, PrismaClient } from "@prisma/client";
import { roundMoney } from "@/shared/lib/money";
import { normalizeCommissionToSar } from "@/features/affiliate/server";
import { computeBalanceWithDb } from "./payout-balance.helper";

interface SettlementTxClient {
  digitalOrder?: { findMany?: unknown };
  appointmentBooking?: { findMany?: unknown };
  userSubscription?: { findFirst?: unknown };
  payoutRequest?: { findMany?: unknown };
  affiliateCommissionLog?: {
    findMany?: (args: unknown) => Promise<Array<{ id: string; commissionAmount: number; currency?: string | null }>>;
    updateMany?: (args: unknown) => Promise<unknown>;
  };
  affiliateConversion?: {
    findMany?: (args: unknown) => Promise<Array<{ id: string; commissionAmount: number; currency?: string | null }>>;
    updateMany?: (args: unknown) => Promise<unknown>;
  };
}

async function resolveAffiliateSettlementBudget(
  client: SettlementTxClient,
  userId: string,
  payoutAmount: number
): Promise<number> {
  const hasFullBalanceCtx =
    typeof client.digitalOrder?.findMany === "function" &&
    typeof client.appointmentBooking?.findMany === "function" &&
    typeof client.userSubscription?.findFirst === "function" &&
    typeof client.payoutRequest?.findMany === "function" &&
    typeof client.affiliateCommissionLog?.findMany === "function" &&
    typeof client.affiliateConversion?.findMany === "function";
  if (!hasFullBalanceCtx) return payoutAmount;

  const [balance, paidLogs, paidConvs] = await Promise.all([
    computeBalanceWithDb(client as PrismaClient | Prisma.TransactionClient, userId),
    client.affiliateCommissionLog!.findMany!({
      where: { referrerId: userId, status: "PAID" },
      select: { id: true, commissionAmount: true, currency: true },
    }),
    client.affiliateConversion!.findMany!({
      where: { link: { affiliateUserId: userId }, status: "PAID_OUT" },
      select: { id: true, commissionAmount: true, currency: true },
    }),
  ]);
  let alreadySettled = 0;
  for (const row of [...(Array.isArray(paidLogs) ? paidLogs : []), ...(Array.isArray(paidConvs) ? paidConvs : [])]) {
    alreadySettled += await normalizeCommissionToSar(Number(row.commissionAmount) || 0, row.currency || "SAR");
  }
  const unsettledAffiliate = Math.max(
    0,
    Math.round((balance.totalWithdrawn - balance.storeNetEarnings - alreadySettled) * 100) / 100
  );
  const maxAllowed = Math.max(0, Math.round((balance.totalWithdrawn - alreadySettled) * 100) / 100);
  return Math.min(maxAllowed, Math.max(payoutAmount, unsettledAffiliate));
}

/**
 * Settles platform AffiliateCommissionLog rows (to PAID) and creator AffiliateConversion rows
 * (to PAID_OUT) FIFO up to the eligible transferred payout SAR budget inside a transaction.
 */
export async function settleAffiliateRowsOnPayoutTx(
  tx: unknown,
  params: { userId: string; amount: number; payoutCurrency?: string | null; payoutRef?: string | null }
): Promise<void> {
  if (!Number.isFinite(params.amount) || params.amount <= 0) return;
  const client = tx as SettlementTxClient;
  let remaining = await resolveAffiliateSettlementBudget(client, params.userId, params.amount);
  if (params.payoutCurrency && params.payoutCurrency.toUpperCase() !== "SAR") {
    remaining = await normalizeCommissionToSar(remaining, params.payoutCurrency);
  }
  const now = new Date();

  if (typeof client.affiliateCommissionLog?.findMany === "function" && remaining > 0.001) {
    const clearedLogs = await client.affiliateCommissionLog.findMany({
      where: { referrerId: params.userId, status: "CLEARED" },
      orderBy: { createdAt: "asc" },
      select: { id: true, commissionAmount: true, currency: true },
    });
    const settledIds: string[] = [];
    for (const entry of clearedLogs) {
      if (remaining <= 0.001) break;
      const sarAmount = await normalizeCommissionToSar(Number(entry.commissionAmount) || 0, entry.currency || "SAR");
      if (sarAmount <= 0) continue;
      if (sarAmount <= remaining + 0.001) {
        settledIds.push(entry.id);
        remaining = Math.max(0, roundMoney(remaining - sarAmount, "SAR"));
      }
    }
    if (settledIds.length > 0 && typeof client.affiliateCommissionLog.updateMany === "function") {
      await client.affiliateCommissionLog.updateMany({
        where: { id: { in: settledIds } },
        data: { status: "PAID", paidAt: now },
      });
    }
  }

  if (typeof client.affiliateConversion?.findMany === "function" && remaining > 0.001) {
    const approvedConvs = await client.affiliateConversion.findMany({
      where: { link: { affiliateUserId: params.userId }, status: { in: ["APPROVED", "CLEARED"] } },
      orderBy: { createdAt: "asc" },
      select: { id: true, commissionAmount: true, currency: true },
    });
    const settledConvIds: string[] = [];
    for (const conv of approvedConvs) {
      if (remaining <= 0.001) break;
      const sarAmount = await normalizeCommissionToSar(Number(conv.commissionAmount) || 0, conv.currency || "SAR");
      if (sarAmount <= 0) continue;
      if (sarAmount <= remaining + 0.001) {
        settledConvIds.push(conv.id);
        remaining = Math.max(0, roundMoney(remaining - sarAmount, "SAR"));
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
