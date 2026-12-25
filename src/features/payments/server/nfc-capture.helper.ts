import { prisma } from "@/shared/db";
import { toleranceForCurrency } from "@/shared/lib/money";
import { resolveCapturedGatewayTxId } from "./psp-webhook-parsers.service";
import {
  type CaptureExpectedAmounts,
  handleLateCancelledNfcPayment,
  recordNfcFinancialInvoice,
} from "./nfc-capture-invoice.helper";

export type { CaptureExpectedAmounts };
export { recordNfcFinancialInvoice };

/** Validates webhook-reported currency and amount against expected order totals. */
export function assertExpectedPayment(
  expectedAmount: number,
  expectedCurrency: string | null | undefined,
  expected?: CaptureExpectedAmounts
) {
  if (
    expected?.paidCurrency &&
    expectedCurrency &&
    expected.paidCurrency.toUpperCase() !== expectedCurrency.toUpperCase()
  ) {
    throw new Error("WEBHOOK_CURRENCY_MISMATCH");
  }
  const tolerance = toleranceForCurrency(expectedCurrency || expected?.paidCurrency || "SAR");
  if (
    typeof expected?.paidAmount === "number" &&
    Number.isFinite(expected.paidAmount) &&
    expectedAmount > 0 &&
    expected.paidAmount + tolerance < expectedAmount
  ) {
    throw new Error("WEBHOOK_AMOUNT_UNDERPAID");
  }
}

/** Captures a pending NFC card order atomically, increments coupon usage, and records invoice. */
export async function captureNfcCardOrder(
  gatewayTxId: string,
  expected?: CaptureExpectedAmounts
) {
  const nfcOrder = await prisma.nfcCardOrder?.findFirst?.({
    where: { OR: [{ paymentTxId: gatewayTxId }, { clientReferenceId: gatewayTxId }, { id: gatewayTxId }] },
  });
  if (!nfcOrder) return null;
  if (nfcOrder.status === "CANCELLED") {
    return handleLateCancelledNfcPayment(nfcOrder, gatewayTxId, expected);
  }
  if (nfcOrder.status !== "PENDING_PAYMENT") {
    return { kind: "NFC_ORDER" as const, alreadyPaid: true, order: nfcOrder };
  }

  assertExpectedPayment(nfcOrder.amountTotal, nfcOrder.currency, expected);

  const resolvedTx = resolveCapturedGatewayTxId({
    existingTxId: nfcOrder.paymentTxId,
    resolvedPaymentId: expected?.resolvedPaymentId,
  });
  const resolvedGateway = (
    expected?.gatewayCode ||
    (nfcOrder as { gatewayCode?: string | null }).gatewayCode ||
    "psp"
  ).toLowerCase();
  const txUpdate = {
    ...(resolvedTx ? { paymentTxId: resolvedTx } : {}),
    ...(resolvedGateway !== "psp" ? { gatewayCode: resolvedGateway } : {}),
  };

  if (typeof (prisma.nfcCardOrder as unknown as { updateMany?: unknown })?.updateMany === "function") {
    const claimed = await prisma.nfcCardOrder.updateMany({
      where: { id: nfcOrder.id, status: "PENDING_PAYMENT" },
      data: { status: "PAID_PENDING_PRINT", paidAt: new Date(), ...txUpdate },
    });
    if (claimed.count === 0) {
      return { kind: "NFC_ORDER" as const, alreadyPaid: true, order: nfcOrder };
    }
    if (nfcOrder.couponCode && typeof prisma.promotionCoupon?.updateMany === "function") {
      await prisma.promotionCoupon
        .updateMany({
          where: { code: nfcOrder.couponCode, isActive: true },
          data: { usedCount: { increment: 1 } },
        })
        .catch(() => {});
    }
    const updatedNfc = await prisma.nfcCardOrder.findUnique({ where: { id: nfcOrder.id } });
    await recordNfcFinancialInvoice(
      { ...(updatedNfc ?? nfcOrder), gatewayCode: resolvedGateway },
      resolvedTx || gatewayTxId
    );
    return { kind: "NFC_ORDER" as const, order: updatedNfc ?? nfcOrder };
  }

  const updatedNfc = await prisma.nfcCardOrder.update({
    where: { id: nfcOrder.id },
    data: { status: "PAID_PENDING_PRINT", paidAt: new Date(), ...txUpdate },
  });
  await recordNfcFinancialInvoice(
    { ...updatedNfc, gatewayCode: resolvedGateway },
    resolvedTx || gatewayTxId
  );
  return { kind: "NFC_ORDER" as const, order: updatedNfc };
}
