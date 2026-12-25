import { prisma } from "@/shared/db";
import { roundMoney, convertMoney } from "@/shared/lib/money";
import { getActiveCurrencyCatalog } from "@/shared/server/currency-catalog.server";
import { refundLivePspPayment } from "./psp-refund.service";
import { generateZatcaPhase1TlvBase64, resolvePlatformTaxConfig } from "./zatca-tlv.service";

export interface CaptureExpectedAmounts {
  paidAmount?: number | null;
  paidCurrency?: string | null;
  resolvedPaymentId?: string | null;
  gatewayCode?: string | null;
}

export async function handleLateCancelledNfcPayment(
  nfcOrder: {
    id: string;
    userId: string;
    amountTotal: number;
    currency: string;
    gatewayCode?: string | null;
    paymentTxId: string | null;
    isSandbox?: boolean;
  },
  gatewayTxId: string,
  expected?: CaptureExpectedAmounts
) {
  const gatewayCode = (expected?.gatewayCode || nfcOrder.gatewayCode || "").toLowerCase();
  let lateRefunded = false;
  if (!nfcOrder.isSandbox && nfcOrder.amountTotal > 0 && gatewayCode) {
    const pg = await prisma.paymentGateway?.findUnique?.({
      where: { code: gatewayCode },
      select: { secretKeyEncrypted: true },
    });
    const rawTx = expected?.resolvedPaymentId || nfcOrder.paymentTxId || gatewayTxId;
    const refundRes = await refundLivePspPayment({
      gatewayCode,
      secretKeyEncrypted: pg?.secretKeyEncrypted,
      providerTxId: rawTx,
      amount: nfcOrder.amountTotal,
      currency: nfcOrder.currency || "SAR",
    });
    lateRefunded = refundRes.ok;
    if (refundRes.ok) {
      await prisma.nfcCardOrder.updateMany?.({
        where: { id: nfcOrder.id, status: "CANCELLED" },
        data: { status: "REFUNDED" },
      });
    }
    await Promise.resolve(
      prisma.financialAuditLog?.create?.({
        data: {
          adminId: nfcOrder.userId,
          action: refundRes.ok ? "NFC_LATE_PAYMENT_REFUNDED" : "NFC_LATE_PAYMENT_REFUND_FAILED",
          entity: "NfcCardOrder",
          entityId: nfcOrder.id,
          details: { gatewayCode, providerTxId: rawTx, error: refundRes.error ?? null },
        },
      })
    ).catch((err: unknown) => console.error("NFC late-refund audit log error:", err));
  }
  return { kind: "NFC_ORDER" as const, alreadyClosed: true, lateRefunded, order: nfcOrder };
}

/** Records or updates the financial invoice for a captured NFC order using platform tax config. */
export async function recordNfcFinancialInvoice(
  nfcOrder: {
    id: string;
    userId: string;
    amountTotal: number;
    currency: string;
    country?: string | null;
    gatewayCode?: string | null;
    paymentTxId: string | null;
  },
  gatewayTxId: string
) {
  if (!prisma.financialInvoice?.upsert || nfcOrder.amountTotal <= 0) return;
  const taxCfg = resolvePlatformTaxConfig();
  const safeCurrency = (nfcOrder.currency || "SAR").toUpperCase();
  const isSaudiTaxable = nfcOrder.country ? nfcOrder.country.toUpperCase() === "SA" : safeCurrency === "SAR";
  const vatRate = isSaudiTaxable && Boolean(taxCfg.vatNumber) ? taxCfg.vatRate : 0.0;
  const subtotal =
    vatRate > 0
      ? roundMoney(nfcOrder.amountTotal / (1 + vatRate), safeCurrency)
      : roundMoney(nfcOrder.amountTotal, safeCurrency);
  const tax = roundMoney(nfcOrder.amountTotal - subtotal, safeCurrency);
  const paidAt = new Date();
  let totalSarForQr = nfcOrder.amountTotal;
  let taxSarForQr = tax;
  if (safeCurrency !== "SAR" && taxCfg.vatNumber) {
    const catalog = await getActiveCurrencyCatalog();
    totalSarForQr = convertMoney({ amount: nfcOrder.amountTotal, fromCurrency: safeCurrency, toCurrency: "SAR", specs: catalog.rateMap, rates: catalog.numericRateMap });
    taxSarForQr = convertMoney({ amount: tax, fromCurrency: safeCurrency, toCurrency: "SAR", specs: catalog.rateMap, rates: catalog.numericRateMap });
  }
  const zatcaQr =
    taxCfg.vatNumber && nfcOrder.amountTotal > 0
      ? generateZatcaPhase1TlvBase64({
          sellerName: taxCfg.sellerName,
          vatNumber: taxCfg.vatNumber,
          timestampIso: paidAt.toISOString(),
          totalWithVat: totalSarForQr,
          vatAmount: taxSarForQr,
        })
      : null;
  const safeGateway = (nfcOrder.gatewayCode || "psp").toLowerCase();

  try {
    await prisma.financialInvoice.upsert({
      where: { clientReferenceId: `nfc:${nfcOrder.id}` },
      update: { status: "PAID", paidAt, gatewayCode: safeGateway },
      create: {
        invoiceNumber: `INV-NFC-${nfcOrder.id}`,
        userId: nfcOrder.userId,
        amountSubtotal: subtotal,
        vatRate,
        taxAmount: tax,
        amountTotal: nfcOrder.amountTotal,
        zatcaQr,
        currency: safeCurrency,
        gatewayCode: safeGateway,
        gatewayTxId: nfcOrder.paymentTxId || gatewayTxId,
        clientReferenceId: `nfc:${nfcOrder.id}`,
        status: "PAID",
        paidAt,
      },
    });
  } catch (err) {
    console.error("NFC financial invoice upsert failed:", err);
  }
}
