import { CurrencyExponent, currencyDecimals, normalizeCurrencyCode } from "../currency-units";

/**
 * Canonical fallback FX rates anchored strictly to 1 USD (units per 1 USD).
 * Used only when a DB CurrencyConfig map is unavailable or a test omits DB rows.
 */
export const BASELINE_RATES_TO_USD: Record<string, number> = {
  USD: 1.0,
  SAR: 3.7508,
  AED: 3.6725,
  QAR: 3.64,
  KWD: 0.3075,
  BHD: 0.376,
  OMR: 0.3845,
  JOD: 0.709,
  EGP: 50.25,
  EUR: 0.955,
  GBP: 0.792,
  TRY: 35.8,
  CAD: 1.415,
  AUD: 1.545,
};

export const FALLBACK_RATES_TO_USD: Record<string, number> = BASELINE_RATES_TO_USD;

export interface CurrencyMetadataEntry {
  nameAr: string;
  nameEn: string;
  symbol: string;
  symbolEn: string;
}

export const CURRENCY_METADATA_DEFAULTS: Record<string, CurrencyMetadataEntry> = {
  SAR: { nameAr: "ريال سعودي", nameEn: "Saudi Riyal", symbol: "ر.س", symbolEn: "SAR" },
  AED: { nameAr: "درهم إماراتي", nameEn: "UAE Dirham", symbol: "د.إ", symbolEn: "AED" },
  KWD: { nameAr: "دينار كويتي", nameEn: "Kuwaiti Dinar", symbol: "د.ك", symbolEn: "KWD" },
  QAR: { nameAr: "ريال قطري", nameEn: "Qatari Riyal", symbol: "ر.ق", symbolEn: "QAR" },
  BHD: { nameAr: "دينار بحريني", nameEn: "Bahraini Dinar", symbol: "د.ب", symbolEn: "BHD" },
  OMR: { nameAr: "ريال عماني", nameEn: "Omani Rial", symbol: "ر.ع", symbolEn: "OMR" },
  JOD: { nameAr: "دينار أردني", nameEn: "Jordanian Dinar", symbol: "د.أ", symbolEn: "JOD" },
  EGP: { nameAr: "جنيه مصري", nameEn: "Egyptian Pound", symbol: "ج.م", symbolEn: "EGP" },
  USD: { nameAr: "دولار أمريكي", nameEn: "US Dollar", symbol: "$", symbolEn: "USD" },
  EUR: { nameAr: "يورو أوروبي", nameEn: "Euro", symbol: "€", symbolEn: "EUR" },
  GBP: { nameAr: "جنيه إسترليني", nameEn: "British Pound", symbol: "£", symbolEn: "GBP" },
};

export interface CurrencySpec {
  code: string;
  nameAr: string;
  nameEn?: string | null;
  symbol: string;
  symbolEn?: string | null;
  decimals: CurrencyExponent;
  exchangeRateToUSD: number;
  isBaseCurrency: boolean;
  isActive: boolean;
  isRateLocked?: boolean;
  fxRateSource?: string;
  fxRateUpdatedAt?: Date | string | null;
  autoDetectCountries?: string[];
}

export interface PublicCurrencyDTO {
  code: string;
  nameAr: string;
  nameEn: string;
  symbol: string;
  symbolEn: string;
  decimals: CurrencyExponent;
  rate: number;
  isBase: boolean;
  isRateLocked: boolean;
  fxRateSource: string;
  fxRateUpdatedAt: string | null;
  countries: string[];
}

export type CurrencySpecInput = CurrencySpec[] | Record<string, CurrencySpec>;

/** Converts an array or map of CurrencySpec entries into a normalized uppercase lookup map. */
export function buildSpecMap(specs?: CurrencySpecInput): Record<string, CurrencySpec> {
  if (!specs) return {};
  if (!Array.isArray(specs)) return specs;

  const map: Record<string, CurrencySpec> = {};
  for (const spec of specs) {
    const code = normalizeCurrencyCode(spec.code);
    if (!code) continue;
    map[code] = {
      ...spec,
      code,
      decimals: currencyDecimals(code, spec.decimals),
    };
  }
  return map;
}

/** Resolves a display symbol matching locale (`ar` vs `en`/`fr`). */
export function resolveCurrencySymbol(
  specOrCode: Pick<CurrencySpec, "code" | "symbol" | "symbolEn"> | string,
  locale = "ar"
): string {
  const isArabic = locale === "ar" || locale.startsWith("ar-");
  if (typeof specOrCode === "string") {
    const code = normalizeCurrencyCode(specOrCode);
    const meta = CURRENCY_METADATA_DEFAULTS[code];
    if (!meta) return code;
    return isArabic ? meta.symbol : meta.symbolEn;
  }

  const code = normalizeCurrencyCode(specOrCode.code);
  const meta = CURRENCY_METADATA_DEFAULTS[code];
  if (isArabic) {
    return specOrCode.symbol || meta?.symbol || code;
  }
  return specOrCode.symbolEn || meta?.symbolEn || (code === "SAR" ? "SAR" : specOrCode.symbol || code);
}

/** Resolves full CurrencySpec metadata with safe baseline defaults for omitted fields. */
export function resolveCurrencySpec(
  codeInput: string | null | undefined,
  specs?: CurrencySpecInput,
  fallbackRates: Record<string, number> = BASELINE_RATES_TO_USD
): CurrencySpec {
  const code = normalizeCurrencyCode(codeInput || "SAR");
  const specMap = buildSpecMap(specs);
  const matched = specMap[code];
  if (matched) return matched;

  const meta = CURRENCY_METADATA_DEFAULTS[code];
  const fallbackRate = fallbackRates[code] > 0 ? fallbackRates[code] : BASELINE_RATES_TO_USD[code] ?? 1.0;
  return {
    code,
    nameAr: meta?.nameAr || code,
    nameEn: meta?.nameEn || code,
    symbol: meta?.symbol || code,
    symbolEn: meta?.symbolEn || code,
    decimals: currencyDecimals(code),
    exchangeRateToUSD: fallbackRate,
    isBaseCurrency: code === "SAR",
    isActive: true,
    isRateLocked: code === "USD",
    fxRateSource: "SEED",
    fxRateUpdatedAt: null,
  };
}
