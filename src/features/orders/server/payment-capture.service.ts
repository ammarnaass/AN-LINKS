import { prisma } from "@/shared/db";
import { resolveMediaEntitlementSecret } from "@/shared/lib/media-entitlement-secret";
import { confirmPendingBookingAtomic } from "@/features/appointments/server";
import { createEntitlementToken } from "@/features/bio/server";
import { captureNfcCardOrder, assertExpectedPayment, resolveCapturedGatewayTxId, type CaptureExpectedAmounts } from "@/features/payments/server";
import { processOutOfStockBumpRefunds } from "./order-refund.service";
import { handleParentOrderStockExhaustedRefund } from "./order-stock-refund.helper";
import {
  computeOrderExpectedTotal,
  executeDigitalOrderCaptureTx,
  finalizeCapturedOrderFulfillment,
} from "./order-capture-tx.helper";

export type { CaptureExpectedAmounts };

/** Captures a pending digital order (and its pending child order bumps) by gateway transaction ID. */
export async function captureDigitalOrderByGatewayTxId(gatewayTxId: string, expected?: CaptureExpectedAmounts) {
  const existing = await prisma.digitalOrder.findFirst({
    where: { parentOrderId: null, OR: [{ gatewayTxId }, { clientReferenceId: gatewayTxId }] },
    include: { product: true },
  });
  if (!existing) return null;
  if (existing.status === "PAID") {
    const entitlementToken =
      existing.product.productType === "LOCKED_MEDIA"
        ? createEntitlementToken(existing.productId, existing.buyerEmail, resolveMediaEntitlementSecret())
        : null;
    return { alreadyPaid: true, order: existing, entitlementToken };
  }
  if (existing.status === "REFUNDED" || existing.status === "REFUND_PENDING") {
    return { alreadyClosed: true, order: existing };
  }

  const expectedTotal = await computeOrderExpectedTotal(existing.id, existing.amount);
  assertExpectedPayment(expectedTotal, existing.currency, expected);

  const resolvedParentTx = resolveCapturedGatewayTxId({
    existingTxId: existing.gatewayTxId,
    clientReferenceId: existing.clientReferenceId,
    resolvedPaymentId: expected?.resolvedPaymentId,
  });

  let txResult;
  try {
    txResult = await executeDigitalOrderCaptureTx({
      existing,
      resolvedParentTx,
      resolvedPaymentId: expected?.resolvedPaymentId,
    });
  } catch (err) {
    if (err instanceof Error && err.message === "STOCK_EXHAUSTED") {
      return handleParentOrderStockExhaustedRefund({ order: existing, totalGrossAmount: expectedTotal, resolvedParentTx, expected });
    }
    throw err;
  }

  if (txResult.skippedDuplicate) return { alreadyPaid: true, order: existing, entitlementToken: null };
  if (txResult.outOfStockBumps.length > 0) {
    await processOutOfStockBumpRefunds(txResult.outOfStockBumps).catch((err) =>
      console.error("Out-of-stock bump refund error:", err)
    );
  }

  return finalizeCapturedOrderFulfillment({
    existing,
    updated: txResult.updated,
    totalGrossAmount: txResult.totalGrossAmount,
    capturedBumpsCount: txResult.capturedBumpsCount,
    capturedBumps: txResult.capturedBumps,
    expected,
  });
}

/** Captures a digital store order, appointment booking, or NFC card order by gateway transaction ID. */
export async function captureStoreOrBookingPayment(gatewayTxId: string, expected?: CaptureExpectedAmounts) {
  const orderCapture = await captureDigitalOrderByGatewayTxId(gatewayTxId, expected);
  if (orderCapture) return { kind: "DIGITAL_ORDER" as const, ...orderCapture };

  const bookingCapture = await confirmPendingBookingAtomic(gatewayTxId, expected);
  if (bookingCapture) return { kind: "APPOINTMENT" as const, ...bookingCapture };

  return captureNfcCardOrder(gatewayTxId, expected);
}
