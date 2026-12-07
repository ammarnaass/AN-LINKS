export {
  GCC_EXCHANGE_RATES,
  detectCurrencyFromCountry,
  calculateRemainingTime,
  buildGeoRatesFromConfigs,
  convertAndFormatPrice,
  resolveEffectiveProductPrice,
} from "../utils/geo-pricing.utils";

export function assertProductStockAvailable(product: {
  stockLimit?: number | null;
  salesCount?: number | null;
}): void {
  if (
    typeof product.stockLimit === "number" &&
    product.stockLimit > 0 &&
    (product.salesCount ?? 0) >= product.stockLimit
  ) {
    throw new Error("STOCK_EXHAUSTED");
  }
}

export interface PppDiscountResult {
  discountPercent: number;
  discountAmount: number;
  finalAmount: number;
  tierLabel: string | null;
}

const PPP_TIER_30_COUNTRIES = new Set(["EG", "JO", "MA", "TN", "DZ", "LB", "IQ", "PS", "SD", "YE"]);
const PPP_TIER_40_COUNTRIES = new Set(["IN", "PK", "BD", "ID", "NG"]);

/**
 * Computes regional Purchasing Power Parity (PPP) discount when enabled by the creator.
 * Base GCC and high-income markets pay standard pricing; eligible developing regions receive automatic parity relief.
 */
export function resolveRegionalPppDiscount(
  countryCode: string | null | undefined,
  baseAmount: number,
  pppEnabled: boolean | null | undefined
): PppDiscountResult {
  const safeAmount = Math.max(0, Number(baseAmount) || 0);
  const code = (countryCode || "").toUpperCase().trim();

  if (!pppEnabled || !code || safeAmount <= 0) {
    return { discountPercent: 0, discountAmount: 0, finalAmount: safeAmount, tierLabel: null };
  }

  let discountPercent = 0;
  let tierLabel: string | null = null;

  if (PPP_TIER_30_COUNTRIES.has(code)) {
    discountPercent = 30;
    tierLabel = `خصم تكافؤ القوة الشرائية (${code})`;
  } else if (PPP_TIER_40_COUNTRIES.has(code)) {
    discountPercent = 40;
    tierLabel = `خصم تكافؤ القوة الشرائية (${code})`;
  }

  if (discountPercent === 0) {
    return { discountPercent: 0, discountAmount: 0, finalAmount: safeAmount, tierLabel: null };
  }

  const discountAmount = Math.round(((safeAmount * discountPercent) / 100) * 100) / 100;
  const finalAmount = Math.max(0.01, Math.round((safeAmount - discountAmount) * 100) / 100);

  return { discountPercent, discountAmount, finalAmount, tierLabel };
}
