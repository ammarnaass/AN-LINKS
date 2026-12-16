import {
  BASELINE_RATES_TO_USD,
  CURRENCY_METADATA_DEFAULTS,
  CurrencySpec,
  convertMoney,
  currencyDecimals,
  formatMoney,
  normalizeCurrencyCode,
} from "@/shared/lib/money";
import {
  CountdownTimeRemaining,
  GeoCurrencyRate,
  ConvertedPriceResult,
} from "../types/scarcity.types";

const BASELINE_SAR_PER_USD = BASELINE_RATES_TO_USD.SAR;

/** Derived view over canonical `BASELINE_RATES_TO_USD` (zero independent FX rates). */
export const GCC_EXCHANGE_RATES: Record<string, GeoCurrencyRate> = Object.fromEntries(
  Object.entries(BASELINE_RATES_TO_USD).map(([code, usdRate]) => {
    const meta = CURRENCY_METADATA_DEFAULTS[code];
    return [
      code,
      {
        code,
        nameAr: meta?.nameAr || code,
        symbol: meta?.symbol || code,
        sarRate: usdRate / BASELINE_SAR_PER_USD,
      },
    ];
  })
);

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
    return { totalSeconds: 0, hours: 0, minutes: 0, seconds: 0, isExpired: true };
  }

  const totalSeconds = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { totalSeconds, hours, minutes, seconds, isExpired: false };
}

export function buildGeoRatesFromConfigs(
  configs: Array<{
    code: string;
    symbol: string;
    nameAr?: string;
    decimals?: number;
    exchangeRateToUSD?: number;
    rate?: number;
  }>
): Record<string, GeoCurrencyRate> {
  const map: Record<string, GeoCurrencyRate> = { ...GCC_EXCHANGE_RATES };
  const getRate = (c: { exchangeRateToUSD?: number; rate?: number }) => Number(c.exchangeRateToUSD ?? c.rate);
  const sarConfig = configs.find((c) => c.code.toUpperCase() === "SAR" && getRate(c) > 0);
  const usdToSar = sarConfig ? getRate(sarConfig) : BASELINE_SAR_PER_USD;

  for (const c of configs) {
    const code = normalizeCurrencyCode(c.code);
    const rateToUsd = getRate(c);
    if (!code || !Number.isFinite(rateToUsd) || rateToUsd <= 0) continue;
    const meta = CURRENCY_METADATA_DEFAULTS[code];
    map[code] = {
      code,
      nameAr: c.nameAr || meta?.nameAr || code,
      symbol: c.symbol || meta?.symbol || code,
      sarRate: rateToUsd / usdToSar,
    };
  }
  return map;
}

export function convertAndFormatPrice(
  amount: number,
  fromCurrency = "SAR",
  toCurrency = "SAR",
  rateMap: Record<string, GeoCurrencyRate> = GCC_EXCHANGE_RATES,
  intlLocale = "ar-SA"
): ConvertedPriceResult {
  const fromCode = normalizeCurrencyCode(fromCurrency);
  const toCode = normalizeCurrencyCode(toCurrency);
  const fromEntry = rateMap[fromCode] || GCC_EXCHANGE_RATES[fromCode] || GCC_EXCHANGE_RATES.SAR;
  const toEntry = rateMap[toCode] || GCC_EXCHANGE_RATES[toCode] || GCC_EXCHANGE_RATES.SAR;

  const specs: Record<string, CurrencySpec> = {
    [fromCode]: {
      code: fromCode,
      nameAr: fromEntry.nameAr,
      symbol: fromEntry.symbol,
      decimals: currencyDecimals(fromCode),
      exchangeRateToUSD: fromEntry.sarRate * BASELINE_SAR_PER_USD,
      isBaseCurrency: fromCode === "SAR",
      isActive: true,
    },
    [toCode]: {
      code: toCode,
      nameAr: toEntry.nameAr,
      symbol: toEntry.symbol,
      decimals: currencyDecimals(toCode),
      exchangeRateToUSD: toEntry.sarRate * BASELINE_SAR_PER_USD,
      isBaseCurrency: toCode === "SAR",
      isActive: true,
    },
  };

  const convertedAmount = convertMoney({
    amount,
    fromCurrency: fromCode,
    toCurrency: toCode,
    specs,
  });

  const isEstimated = toCode !== fromCode;
  const locale = intlLocale.startsWith("ar") ? "ar" : intlLocale.startsWith("fr") ? "fr" : "en";
  const formattedText = formatMoney(convertedAmount, specs[toCode], locale);

  return {
    originalPrice: amount,
    originalCurrency: fromCode,
    convertedPrice: convertedAmount,
    targetCurrency: toCode,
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
