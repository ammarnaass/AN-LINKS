import type { UpdateCurrencyInput } from "../types/admin.types";

export interface CurrencyRateUpdateSource {
  code: string;
  nameAr: string;
  nameEn: string;
  symbol: string;
  symbolEn: string;
  decimals: number;
  exchangeRateToUSD: number;
  isActive: boolean;
  isRateLocked: boolean;
  isBaseCurrency: boolean;
  autoDetectCountries: string;
  isUsdPivot: boolean;
}

/** Splits and normalizes a comma-separated country-code list for currency auto-detection. */
export function parseAutoDetectCountries(raw: string): string[] {
  return raw.split(",").map((c) => c.trim().toUpperCase()).filter(Boolean);
}

/** Builds the currency update payload with USD pivot and base-currency normalization applied. */
export function buildCurrencyRateUpdateInput(source: CurrencyRateUpdateSource): UpdateCurrencyInput {
  return {
    code: source.code,
    nameAr: source.nameAr.trim() || undefined,
    nameEn: source.nameEn.trim() || undefined,
    symbol: source.symbol.trim() || undefined,
    symbolEn: source.symbolEn.trim() || undefined,
    decimals: source.decimals,
    exchangeRateToUSD: source.isUsdPivot ? 1.0 : Number(source.exchangeRateToUSD),
    isActive: source.isBaseCurrency ? true : source.isActive,
    isRateLocked: source.isUsdPivot ? true : source.isRateLocked,
    isBaseCurrency: source.isBaseCurrency,
    autoDetectCountries: parseAutoDetectCountries(source.autoDetectCountries),
  };
}
