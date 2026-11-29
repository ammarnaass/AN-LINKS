export interface ZatcaInvoiceInput {
  sellerName: string;
  vatNumber: string;
  timestampIso: string;
  totalWithVat: number;
  vatAmount: number;
}

export interface VatBreakdown {
  subtotal: number;
  vatRate: number;
  taxAmount: number;
  amountTotal: number;
  zatcaQr: string | null;
}

function encodeTlvField(tag: number, value: string): Buffer {
  const valBuf = Buffer.from(value, "utf8");
  const header = Buffer.from([tag, valBuf.length]);
  return Buffer.concat([header, valBuf]);
}

/**
 * Generates a compliant ZATCA Phase 1 Base64 TLV QR string
 * containing Tags 1-5 per Saudi ZATCA e-invoicing specification.
 */
export function generateZatcaPhase1TlvBase64(input: ZatcaInvoiceInput): string {
  const fields = [
    encodeTlvField(1, input.sellerName.trim()),
    encodeTlvField(2, input.vatNumber.trim()),
    encodeTlvField(3, input.timestampIso),
    encodeTlvField(4, input.totalWithVat.toFixed(2)),
    encodeTlvField(5, input.vatAmount.toFixed(2)),
  ];
  return Buffer.concat(fields).toString("base64");
}

export function resolvePlatformTaxConfig() {
  const sellerName = (process.env.ZATCA_SELLER_NAME || "AN LINKS Digital Platform").trim();
  const vatNumber = (process.env.ZATCA_VAT_NUMBER || "").trim();
  const parsedRate = Number(process.env.ZATCA_VAT_RATE);
  const vatRate =
    Number.isFinite(parsedRate) && parsedRate >= 0 && parsedRate <= 1
      ? parsedRate
      : vatNumber
        ? 0.15
        : 0.0;
  return { sellerName, vatNumber, vatRate };
}

/**
 * Computes VAT breakdown on post-discount net amount.
 * Only adds 15% KSA VAT when ZATCA_VAT_NUMBER is configured (or vatRate > 0) and currency is SAR or taxable.
 */
export function computeVatBreakdown(params: {
  netSubtotal: number;
  currency?: string;
  timestamp?: Date;
  vatRateOverride?: number;
}): VatBreakdown {
  const cfg = resolvePlatformTaxConfig();
  const safeCurrency = (params.currency || "SAR").toUpperCase();
  const isSaudiTaxable = safeCurrency === "SAR" || Boolean(cfg.vatNumber);
  const rate =
    typeof params.vatRateOverride === "number"
      ? params.vatRateOverride
      : isSaudiTaxable && cfg.vatNumber
        ? cfg.vatRate
        : 0.0;

  const subtotal = Math.max(0, Math.round(params.netSubtotal * 100) / 100);
  const taxAmount = Math.round(subtotal * rate * 100) / 100;
  const amountTotal = Math.round((subtotal + taxAmount) * 100) / 100;

  const zatcaQr =
    cfg.vatNumber && amountTotal > 0
      ? generateZatcaPhase1TlvBase64({
          sellerName: cfg.sellerName,
          vatNumber: cfg.vatNumber,
          timestampIso: (params.timestamp || new Date()).toISOString(),
          totalWithVat: amountTotal,
          vatAmount: taxAmount,
        })
      : null;

  return { subtotal, vatRate: rate, taxAmount, amountTotal, zatcaQr };
}
