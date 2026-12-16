import { CurrencyExponent, currencyDecimals, normalizeCurrencyCode } from "../currency-units";
import {
  BASELINE_RATES_TO_USD,
  buildSpecMap,
  CurrencySpec,
  CurrencySpecInput,
  resolveCurrencySymbol,
} from "./currency-spec";

export interface ConvertMoneyInput {
  amount: number;
  fromCurrency: string | null | undefined;
  toCurrency: string | null | undefined;
  specs?: CurrencySpecInput;
  rates?: Record<string, number>;
  fallbackRates?: Record<string, number>;
}

/**
 * Single-step HALF_UP rounding respecting ISO-4217 currency precision (`0 | 2 | 3`).
 */
export function roundMoney(
  amount: number,
  currencyCode: string | null | undefined = "SAR",
  decimalsOverride?: number | null
): number {
  const value = Number(amount);
  if (!Number.isFinite(value) || value === 0) return 0;

  const exp = currencyDecimals(currencyCode || "SAR", decimalsOverride);
  const factor = 10 ** exp;
  const abs = Math.abs(value);

  let roundedAbs: number;
  if (abs < 1e12) {
    roundedAbs = Math.round(Number(`${abs.toFixed(10)}e+${exp}`)) / factor;
  } else {
    roundedAbs = Math.round(abs * factor) / factor;
  }

  return value < 0 ? (roundedAbs === 0 ? 0 : -roundedAbs) : roundedAbs;
}

/**
 * Half-ULP webhook / payment tolerance for a given currency (`0.5 * 10^-decimals`).
 * Prevents false underpay approvals on 0-decimal currencies like JPY (`0.5` instead of `1.0`).
 */
export function toleranceForCurrency(
  currencyCode: string | null | undefined,
  decimalsOverride?: number | null
): number {
  const exp = currencyDecimals(currencyCode || "SAR", decimalsOverride);
  return 0.5 * 10 ** -exp;
}

function resolveUsdRate(
  code: string,
  specMap: Record<string, CurrencySpec>,
  rates?: Record<string, number>,
  fallbackRates: Record<string, number> = BASELINE_RATES_TO_USD
): number | undefined {
  const fromSpec = specMap[code]?.exchangeRateToUSD;
  if (typeof fromSpec === "number" && Number.isFinite(fromSpec) && fromSpec > 0) {
    return fromSpec;
  }
  const fromNumericMap = rates?.[code];
  if (typeof fromNumericMap === "number" && Number.isFinite(fromNumericMap) && fromNumericMap > 0) {
    return fromNumericMap;
  }
  const fromFallback = fallbackRates[code];
  if (typeof fromFallback === "number" && Number.isFinite(fromFallback) && fromFallback > 0) {
    return fromFallback;
  }
  return undefined;
}

/**
 * Converts money cleanly via the USD FX pivot in one full-precision division/multiplication
 * and performs a single HALF_UP rounding step to `targetCurrency`'s ISO-4217 precision.
 */
export function convertMoney(input: ConvertMoneyInput): number {
  const amount = Number(input.amount);
  if (!Number.isFinite(amount) || amount === 0) return 0;

  const from = normalizeCurrencyCode(input.fromCurrency || "SAR");
  const to = normalizeCurrencyCode(input.toCurrency || "SAR");
  const specMap = buildSpecMap(input.specs);
  const targetDecimals = specMap[to]?.decimals ?? currencyDecimals(to);

  if (from === to) {
    return roundMoney(amount, to, targetDecimals);
  }

  const fallback = input.fallbackRates ?? BASELINE_RATES_TO_USD;
  const fromRate = resolveUsdRate(from, specMap, input.rates, fallback);
  const toRate = resolveUsdRate(to, specMap, input.rates, fallback);

  if (!(fromRate && fromRate > 0) || !(toRate && toRate > 0)) {
    return roundMoney(amount, to, targetDecimals);
  }

  return roundMoney((amount / fromRate) * toRate, to, targetDecimals);
}

/**
 * Resolves Intl locale tag (`ar-SA` / `en-US` / `fr-FR`) and formats an amount with exact ISO decimals.
 */
export function formatMoney(
  amount: number,
  specOrCode: Pick<CurrencySpec, "code" | "decimals" | "symbol" | "symbolEn"> | string,
  locale = "ar",
  options?: { useApproxPrefix?: boolean }
): string {
  const code = typeof specOrCode === "string" ? normalizeCurrencyCode(specOrCode) : normalizeCurrencyCode(specOrCode.code);
  const decimals: CurrencyExponent =
    typeof specOrCode === "string"
      ? currencyDecimals(code)
      : currencyDecimals(code, specOrCode.decimals);

  const normalizedAmount = roundMoney(amount, code, decimals);
  const intlLocale =
    locale === "ar" || locale.startsWith("ar-")
      ? "ar-EG"
      : locale === "fr" || locale.startsWith("fr-")
        ? "fr-FR"
        : "en-US";

  const formattedNumber = new Intl.NumberFormat(intlLocale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(normalizedAmount);

  const symbol = resolveCurrencySymbol(specOrCode, locale);
  const prefix = options?.useApproxPrefix ? "≈ " : "";
  return `${prefix}${formattedNumber} ${symbol}`;
}

/**
 * Formats an exchange rate pair (`1 SAR = 0.2666 USD` or `1 USD = 0.3075 KWD`) with 4-digit clarity.
 */
export function formatRatePreview(
  fromCodeInput: string,
  toCodeInput: string,
  specs?: CurrencySpecInput,
  rates?: Record<string, number>,
  locale = "en"
): string {
  const from = normalizeCurrencyCode(fromCodeInput);
  const to = normalizeCurrencyCode(toCodeInput);
  const specMap = buildSpecMap(specs);

  if (from === to) {
    return `1 ${resolveCurrencySymbol(specMap[from] ?? from, locale)} = 1 ${resolveCurrencySymbol(specMap[to] ?? to, locale)}`;
  }

  const fromRate = resolveUsdRate(from, specMap, rates);
  const toRate = resolveUsdRate(to, specMap, rates);
  if (!(fromRate && fromRate > 0) || !(toRate && toRate > 0)) {
    return `1 ${from} = — ${to}`;
  }

  const crossRate = toRate / fromRate;
  const precision = crossRate < 1 ? 4 : crossRate < 10 ? 4 : 2;
  const formattedRate = Number(crossRate.toFixed(precision)).toString();
  return `1 ${resolveCurrencySymbol(specMap[from] ?? from, locale)} = ${formattedRate} ${resolveCurrencySymbol(specMap[to] ?? to, locale)}`;
}
