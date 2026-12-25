import { prisma } from "@/shared/db";
import { toleranceForCurrency } from "@/shared/lib/money";
import { convertWithCatalog, getActiveCurrencyCatalog } from "@/shared/server/currency-catalog.server";
import { computeBalanceWithDb } from "@/features/settings/server";
import type { getAdminApiCopy } from "@/shared/i18n/utils/admin-api-i18n";
import { handleAdminSarieDispatch } from "./admin-payouts.sarie.helper";
import { runAdminAutoPayout } from "./admin-payouts.auto.helper";
import { applyAdminPayoutTransaction } from "./admin-payouts.tx.helper";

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
    return handleAdminSarieDispatch({ payoutId, adminUserId, t });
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
    const autoResult = await runAdminAutoPayout({ existing, payoutId, t });
    if (!autoResult.ok) return { status: autoResult.status, payload: autoResult.payload };
    nextStatus = autoResult.nextStatus;
    automatedRef = autoResult.automatedRef;
    claimedForAuto = true;
  }

  const catalog = nextStatus === "TRANSFERRED" ? await getActiveCurrencyCatalog() : null;
  const settledBaseAmount = catalog
    ? convertWithCatalog(existing.amount, payoutCurr, catalog.baseCurrency, catalog)
    : undefined;

  const updated = await applyAdminPayoutTransaction({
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
  });

  return { status: 200, payload: { success: true, request: updated } };
}
