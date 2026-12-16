import { prisma } from "@/shared/db";
import { toleranceForCurrency } from "@/shared/lib/money";
import { convertWithCatalog, getActiveCurrencyCatalog } from "@/shared/server/currency-catalog.server";
import {
  computeBalanceWithDb,
  dispatchInstantSariePayout,
  processAutomatedPayout,
  settleAffiliateRowsOnPayoutTx,
} from "@/features/settings/server";
import type { getAdminApiCopy } from "@/shared/i18n/utils/admin-api-i18n";

/** Returns the latest 100 payout requests along with Sarie runtime capability flag. */
export async function listAdminPayoutRequests() {
  const requests = await prisma.payoutRequest.findMany({
    include: {
      user: {
        select: {
          id: true,
          username: true,
          email: true,
          payoutProfile: { select: { bankName: true, iban: true, beneficiaryName: true } },
        },
      },
    },
    orderBy: { requestedAt: "desc" },
    take: 100,
  });

  const sarieEnabled =
    process.env.NODE_ENV !== "production" || process.env.ENABLE_SANDBOX_SARIE_WIRE === "true";
  return { requests, sarieEnabled };
}

/** Processes an admin payout action (approve, transfer, reject, Sarie dispatch, or auto payout). */
export async function executeAdminPayoutAction(params: {
  adminUserId: string;
  body: Record<string, unknown>;
  t: ReturnType<typeof getAdminApiCopy>;
}) {
  const { adminUserId, body, t } = params;
  const payoutId = typeof body.payoutId === "string" ? body.payoutId : "";
  const action = typeof body.action === "string" ? body.action : "";
  const transferReference = typeof body.transferReference === "string" ? body.transferReference : undefined;
  const rejectionReason = typeof body.rejectionReason === "string" ? body.rejectionReason : undefined;

  if (!payoutId || !["APPROVE", "TRANSFERRED", "REJECT", "SARIE_DISPATCH", "AUTO_PAYOUT"].includes(action)) {
    return { status: 400, payload: { success: false, error: t.payoutInvalidData } };
  }

  if (action === "SARIE_DISPATCH") {
    try {
      const result = await dispatchInstantSariePayout(payoutId);
      await prisma.financialAuditLog
        .create({
          data: {
            adminId: adminUserId,
            action: "PAYOUT_SARIE_DISPATCH",
            entity: "PayoutRequest",
            entityId: payoutId,
            details: { txRef: result.sarieTxRef, amount: result.amount },
          },
        })
        .catch(() => {});
      return { status: 200, payload: { success: true, payout: result } };
    } catch (sarieErr) {
      const msg = sarieErr instanceof Error ? sarieErr.message : t.sarieExecErr;
      return { status: 400, payload: { success: false, error: msg } };
    }
  }

  const existing = await prisma.payoutRequest.findUnique({
    where: { id: payoutId },
    include: { user: { include: { payoutProfile: true } } },
  });
  if (!existing) return { status: 404, payload: { success: false, error: t.payoutNotFound } };
  if (existing.status === "TRANSFERRED" || existing.status === "REJECTED" || existing.status === "PROCESSING") {
    return { status: 409, payload: { success: false, error: t.payoutClosedOrBusy } };
  }

  if (
    action === "AUTO_PAYOUT" &&
    process.env.NODE_ENV === "production" &&
    process.env.ENABLE_SANDBOX_SARIE_WIRE !== "true"
  ) {
    return { status: 400, payload: { success: false, error: t.sarieDisabledProd } };
  }

  const payoutCurr = (existing.currency || "SAR").toUpperCase();
  if (
    action !== "REJECT" &&
    typeof prisma.digitalOrder?.findMany === "function" &&
    typeof prisma.payoutRequest?.findMany === "function" &&
    typeof prisma.appointmentBooking?.findMany === "function"
  ) {
    const liveBalance = await computeBalanceWithDb(prisma, existing.userId, existing.id, payoutCurr);
    if (liveBalance.availableBalance + toleranceForCurrency(payoutCurr) < existing.amount) {
      return { status: 409, payload: { success: false, error: t.payoutInsufficientBal } };
    }
  }

  let automatedRef: string | null = null;
  let nextStatus = action === "APPROVE" ? "APPROVED" : action === "TRANSFERRED" ? "TRANSFERRED" : "REJECTED";
  let claimedForAuto = false;

  if (action === "AUTO_PAYOUT") {
    const claim = await prisma.payoutRequest.updateMany({
      where: { id: payoutId, status: { in: ["PENDING", "APPROVED"] } },
      data: { status: "PROCESSING" },
    });
    if (claim.count === 0) return { status: 409, payload: { success: false, error: t.payoutClosedOrBusy } };
    claimedForAuto = true;
    try {
      const autoRes = await processAutomatedPayout(existing, {
        iban: existing.user?.payoutProfile?.iban,
        beneficiaryName: existing.user?.payoutProfile?.beneficiaryName,
        bankName: existing.user?.payoutProfile?.bankName,
      });
      if (!autoRes.success || autoRes.status === "FAILED") {
        await prisma.payoutRequest
          .updateMany({ where: { id: payoutId, status: "PROCESSING" }, data: { status: existing.status } })
          .catch(() => {});
        return { status: 400, payload: { success: false, error: autoRes.error || t.autoPayoutErr } };
      }
      nextStatus = autoRes.status;
      automatedRef = autoRes.externalPayoutRef || null;
    } catch (autoErr) {
      await prisma.payoutRequest
        .updateMany({ where: { id: payoutId, status: "PROCESSING" }, data: { status: existing.status } })
        .catch(() => {});
      throw autoErr;
    }
  }

  const catalog = nextStatus === "TRANSFERRED" ? await getActiveCurrencyCatalog() : null;
  const settledBaseAmount = catalog
    ? convertWithCatalog(existing.amount, payoutCurr, catalog.baseCurrency, catalog)
    : undefined;

  const updated = await prisma.$transaction(async (tx) => {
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

  return { status: 200, payload: { success: true, request: updated } };
}
