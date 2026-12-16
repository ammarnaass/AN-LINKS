import { normalizeCurrencyCode, roundMoney } from "./money";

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
 * containing Tags 1-5 (always normalized to 2-decimal SAR amounts).
 */
export function generateZatcaPhase1TlvBase64(input: ZatcaInvoiceInput): string {
  const totalSar = roundMoney(input.totalWithVat, "SAR", 2);
  const vatSar = roundMoney(input.vatAmount, "SAR", 2);
  const fields = [
    encodeTlvField(1, input.sellerName.trim()),
    encodeTlvField(2, input.vatNumber.trim()),
    encodeTlvField(3, input.timestampIso),
    encodeTlvField(4, totalSar.toFixed(2)),
    encodeTlvField(5, vatSar.toFixed(2)),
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
 * Applies 15% KSA VAT when ZATCA_VAT_NUMBER is configured (or vatRate > 0) and encodes
 * ZATCA Phase 1 TLV Tags 4-5 in SAR using `fxRateToSar` when the invoice currency is non-SAR.
 */
export function computeVatBreakdown(params: {
  netSubtotal: number;
  currency?: string;
  fxRateToSar?: number;
  timestamp?: Date;
  vatRateOverride?: number;
}): VatBreakdown {
  const cfg = resolvePlatformTaxConfig();
  const safeCurrency = normalizeCurrencyCode(params.currency || "SAR");
  const isSaudiTaxable = safeCurrency === "SAR" || Boolean(cfg.vatNumber);
  const rate =
    typeof params.vatRateOverride === "number"
      ? params.vatRateOverride
      : isSaudiTaxable && cfg.vatNumber
        ? cfg.vatRate
        : 0.0;

  const subtotal = Math.max(0, roundMoney(params.netSubtotal, safeCurrency));
  const taxAmount = roundMoney(subtotal * rate, safeCurrency);
  const amountTotal = roundMoney(subtotal + taxAmount, safeCurrency);

  const fxToSar =
    safeCurrency === "SAR"
      ? 1.0
      : typeof params.fxRateToSar === "number" && Number.isFinite(params.fxRateToSar) && params.fxRateToSar > 0
        ? params.fxRateToSar
        : 1.0;

  const zatcaQr =
    cfg.vatNumber && amountTotal > 0
      ? generateZatcaPhase1TlvBase64({
          sellerName: cfg.sellerName,
          vatNumber: cfg.vatNumber,
          timestampIso: (params.timestamp || new Date()).toISOString(),
          totalWithVat: roundMoney(amountTotal * fxToSar, "SAR", 2),
          vatAmount: roundMoney(taxAmount * fxToSar, "SAR", 2),
        })
      : null;

  return { subtotal, vatRate: rate, taxAmount, amountTotal, zatcaQr };
}
