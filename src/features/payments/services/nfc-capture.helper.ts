import { prisma } from "@/shared/db";
import { resolveCapturedGatewayTxId } from "./psp-webhook-parsers.service";

export interface CaptureExpectedAmounts {
  paidAmount?: number | null;
  paidCurrency?: string | null;
  resolvedPaymentId?: string | null;
}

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
  if (
    typeof expected?.paidAmount === "number" &&
    Number.isFinite(expected.paidAmount) &&
    expectedAmount > 0 &&
    expected.paidAmount + 0.05 < expectedAmount
  ) {
    throw new Error("WEBHOOK_AMOUNT_UNDERPAID");
  }
}

/** Captures a pending NFC card order atomically and records its financial invoice. */
export async function captureNfcCardOrder(
  gatewayTxId: string,
  expected?: CaptureExpectedAmounts
) {
  const nfcOrder = await prisma.nfcCardOrder?.findFirst?.({
    where: { OR: [{ paymentTxId: gatewayTxId }, { id: gatewayTxId }] },
  });
  if (!nfcOrder) return null;
  if (nfcOrder.status === "CANCELLED") {
    return { kind: "NFC_ORDER" as const, alreadyClosed: true, order: nfcOrder };
  }
  if (nfcOrder.status !== "PENDING_PAYMENT") {
    return { kind: "NFC_ORDER" as const, alreadyPaid: true, order: nfcOrder };
  }

  assertExpectedPayment(nfcOrder.amountTotal, nfcOrder.currency, expected);

  const resolvedTx = resolveCapturedGatewayTxId({
    existingTxId: nfcOrder.paymentTxId,
    resolvedPaymentId: expected?.resolvedPaymentId,
  });
  const txUpdate = resolvedTx ? { paymentTxId: resolvedTx } : {};

  if (typeof (prisma.nfcCardOrder as unknown as { updateMany?: unknown })?.updateMany === "function") {
    const claimed = await prisma.nfcCardOrder.updateMany({
      where: { id: nfcOrder.id, status: "PENDING_PAYMENT" },
      data: { status: "PAID_PENDING_PRINT", paidAt: new Date(), ...txUpdate },
    });
    if (claimed.count === 0) {
      return { kind: "NFC_ORDER" as const, alreadyPaid: true, order: nfcOrder };
    }
    const updatedNfc = await prisma.nfcCardOrder.findUnique({ where: { id: nfcOrder.id } });
    await recordNfcFinancialInvoice(updatedNfc ?? nfcOrder, resolvedTx || gatewayTxId).catch(() => {});
    return { kind: "NFC_ORDER" as const, order: updatedNfc ?? nfcOrder };
  }

  const updatedNfc = await prisma.nfcCardOrder.update({
    where: { id: nfcOrder.id },
    data: { status: "PAID_PENDING_PRINT", paidAt: new Date(), ...txUpdate },
  });
  await recordNfcFinancialInvoice(updatedNfc, resolvedTx || gatewayTxId).catch(() => {});
  return { kind: "NFC_ORDER" as const, order: updatedNfc };
}

async function recordNfcFinancialInvoice(
  nfcOrder: { id: string; userId: string; amountTotal: number; currency: string; paymentTxId: string | null },
  gatewayTxId: string
) {
  if (!prisma.financialInvoice?.upsert || nfcOrder.amountTotal <= 0) return;
  const subtotal = Math.round((nfcOrder.amountTotal / 1.15) * 100) / 100;
  const tax = Math.round((nfcOrder.amountTotal - subtotal) * 100) / 100;
  await prisma.financialInvoice.upsert({
    where: { clientReferenceId: `nfc:${nfcOrder.id}` },
    update: { status: "PAID", paidAt: new Date() },
    create: {
      invoiceNumber: `INV-NFC-${nfcOrder.id.slice(-8).toUpperCase()}`,
      userId: nfcOrder.userId,
      amountSubtotal: subtotal,
      vatRate: 0.15,
      taxAmount: tax,
      amountTotal: nfcOrder.amountTotal,
      currency: nfcOrder.currency || "SAR",
      gatewayCode: "psp",
      gatewayTxId: nfcOrder.paymentTxId || gatewayTxId,
      clientReferenceId: `nfc:${nfcOrder.id}`,
      status: "PAID",
      paidAt: new Date(),
    },
  });
}
