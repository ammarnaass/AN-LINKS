import { prisma } from "@/shared/db";
import { settleAffiliateRowsOnPayoutTx } from "@/features/settings/server";

interface PayoutTxExisting {
  id: string;
  userId: string;
  amount: number;
  currency: string;
  processedAt: Date | null;
  transferReference: string | null;
  externalPayoutRef: string | null;
}

interface PayoutCatalog {
  baseCurrency: string;
  numericRateMap: Record<string, number>;
}

export async function applyAdminPayoutTransaction(params: {
  existing: PayoutTxExisting;
  payoutId: string;
  adminUserId: string;
  nextStatus: string;
  claimedForAuto: boolean;
  transferReference?: string;
  rejectionReason?: string;
  automatedRef: string | null;
  catalog: PayoutCatalog | null;
  settledBaseAmount: number | undefined;
  payoutCurr: string;
}) {
  const {
    existing,
    payoutId,
    adminUserId,
    nextStatus,
    claimedForAuto,
    transferReference,
    rejectionReason,
    automatedRef,
    catalog,
    settledBaseAmount,
    payoutCurr,
  } = params;

  return prisma.$transaction(async (tx) => {
    const row = await tx.payoutRequest.update({
      where: { id: payoutId, status: claimedForAuto ? "PROCESSING" : { in: ["PENDING", "APPROVED"] } },
      data: {
        status: nextStatus,
        processedAt: nextStatus !== "APPROVED" ? new Date() : existing.processedAt,
        transferReference: transferReference?.trim() || existing.transferReference,
        externalPayoutRef: automatedRef || existing.externalPayoutRef,
        rejectionReason: nextStatus === "REJECTED" ? rejectionReason?.trim() || "مرفوض إدارياً" : null,
        ...(nextStatus === "TRANSFERRED" && catalog
          ? {
              settlementCurrency: payoutCurr,
              settlementAmount: existing.amount,
              baseCurrency: catalog.baseCurrency,
              baseAmount: settledBaseAmount,
              fxRateApplied: catalog.numericRateMap[payoutCurr] || 1.0,
            }
          : {}),
      },
    });
    if (nextStatus === "TRANSFERRED") {
      await settleAffiliateRowsOnPayoutTx(tx, {
        userId: existing.userId,
        amount: existing.amount,
        payoutCurrency: payoutCurr,
        payoutRef: row.transferReference || row.externalPayoutRef,
      });
    }
    if (nextStatus === "REJECTED" && tx.creatorLedgerEntry?.create) {
      await tx.creatorLedgerEntry.create({
        data: {
          userId: existing.userId,
          type: "CREDIT",
          sourceType: "ADJUSTMENT",
          sourceId: existing.id,
          amount: existing.amount,
          currency: existing.currency,
          description: `إعادة رصيد طلب صرف مرفوض (${row.rejectionReason || "مرفوض إدارياً"})`,
          idempotencyKey: `payout_reject:${existing.id}`,
        },
      });
    }
    await tx.financialAuditLog.create({
      data: {
        adminId: adminUserId,
        action: `PAYOUT_${nextStatus}`,
        entity: "PayoutRequest",
        entityId: payoutId,
        details: { amount: existing.amount, transferReference: row.transferReference },
      },
    });
    return row;
  });
}
