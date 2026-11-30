import {
  CountdownTimeRemaining,
  GeoCurrencyRate,
  ConvertedPriceResult,
} from "../types/scarcity.types";

export const GCC_EXCHANGE_RATES: Record<string, GeoCurrencyRate> = {
  SAR: { code: "SAR", nameAr: "ريال سعودي", symbol: "ر.س", sarRate: 1.0 },
  AED: { code: "AED", nameAr: "درهم إماراتي", symbol: "د.إ", sarRate: 0.98 },
  KWD: { code: "KWD", nameAr: "دينار كويتي", symbol: "د.ك", sarRate: 0.082 },
  QAR: { code: "QAR", nameAr: "ريال قطري", symbol: "ر.ق", sarRate: 0.97 },
  BHD: { code: "BHD", nameAr: "دينار بحريني", symbol: "د.ب", sarRate: 0.10 },
  OMR: { code: "OMR", nameAr: "ريال عماني", symbol: "ر.ع", sarRate: 0.103 },
  EGP: { code: "EGP", nameAr: "جنيه مصري", symbol: "ج.م", sarRate: 13.1 },
  JOD: { code: "JOD", nameAr: "دينار أردني", symbol: "د.أ", sarRate: 0.189 },
  USD: { code: "USD", nameAr: "دولار أمريكي", symbol: "$", sarRate: 0.267 },
  EUR: { code: "EUR", nameAr: "يورو", symbol: "€", sarRate: 0.25 },
};

export function detectCurrencyFromCountry(countryCode?: string | null): string {
  if (!countryCode) return "SAR";
  const code = countryCode.toUpperCase().trim();
  const countryMap: Record<string, string> = {
    SA: "SAR",
    AE: "AED",
    KW: "KWD",
    QA: "QAR",
    BH: "BHD",
    OM: "OMR",
    EG: "EGP",
    JO: "JOD",
    US: "USD",
    GB: "USD",
    CA: "USD",
  };
  return countryMap[code] || "SAR";
}

export function calculateRemainingTime(
  endsAt: string | Date,
  now = new Date()
): CountdownTimeRemaining {
  const targetTime = new Date(endsAt).getTime();
  const currentTime = now.getTime();
  const diffMs = targetTime - currentTime;

  if (diffMs <= 0 || isNaN(diffMs)) {
    return {
      totalSeconds: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isExpired: true,
    };
  }

  const totalSeconds = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    totalSeconds,
    hours,
    minutes,
    seconds,
    isExpired: false,
  };
}

export function buildGeoRatesFromConfigs(
  configs: Array<{ code: string; symbol: string; nameAr?: string; exchangeRateToUSD: number }>
): Record<string, GeoCurrencyRate> {
  const map: Record<string, GeoCurrencyRate> = { ...GCC_EXCHANGE_RATES };
  const sarConfig = configs.find((c) => c.code.toUpperCase() === "SAR" && Number(c.exchangeRateToUSD) > 0);
  const usdToSar = sarConfig ? sarConfig.exchangeRateToUSD : 3.75;

  for (const c of configs) {
    const code = c.code.toUpperCase().trim();
    const rateToUsd = Number(c.exchangeRateToUSD);
    if (!code || !Number.isFinite(rateToUsd) || rateToUsd <= 0) continue;
    map[code] = {
      code,
      nameAr: c.nameAr || GCC_EXCHANGE_RATES[code]?.nameAr || code,
      symbol: c.symbol || GCC_EXCHANGE_RATES[code]?.symbol || code,
      sarRate: Math.round((rateToUsd / usdToSar) * 1_000_000) / 1_000_000,
    };
  }
  return map;
}

export function convertAndFormatPrice(
  amount: number,
  fromCurrency = "SAR",
  toCurrency = "SAR",
  rateMap: Record<string, GeoCurrencyRate> = GCC_EXCHANGE_RATES
): ConvertedPriceResult {
  const from = rateMap[fromCurrency.toUpperCase()] || GCC_EXCHANGE_RATES[fromCurrency.toUpperCase()] || GCC_EXCHANGE_RATES.SAR;
  const to = rateMap[toCurrency.toUpperCase()] || GCC_EXCHANGE_RATES[toCurrency.toUpperCase()] || GCC_EXCHANGE_RATES.SAR;

  // Amount normalized to SAR then converted to target
  const amountInSar = amount / from.sarRate;
  const convertedAmount = Math.round(amountInSar * to.sarRate * 100) / 100;

  const isEstimated = to.code !== from.code;
  const formattedText = `${convertedAmount.toLocaleString("ar-SA")} ${to.symbol}`;

  return {
    originalPrice: amount,
    originalCurrency: from.code,
    convertedPrice: convertedAmount,
    targetCurrency: to.code,
    formattedText,
    isEstimated,
  };
}

export function resolveEffectiveProductPrice(
  product: {
    price: number;
    isScarcityActive?: boolean | null;
    flashSalePrice?: number | null;
    flashSaleEndsAt?: Date | string | null;
  },
  now = new Date()
): number {
  if (
    product.isScarcityActive &&
    typeof product.flashSalePrice === "number" &&
    product.flashSalePrice > 0 &&
    product.flashSalePrice < product.price &&
    product.flashSaleEndsAt
  ) {
    const endsAtMs = new Date(product.flashSaleEndsAt).getTime();
    if (!Number.isNaN(endsAtMs) && endsAtMs > now.getTime()) {
      return product.flashSalePrice;
    }
  }
  return product.price;
}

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
  const finalAmount = Math.max(1, Math.round((safeAmount - discountAmount) * 100) / 100);

  return { discountPercent, discountAmount, finalAmount, tierLabel };
}
