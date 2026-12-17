import {
  BASELINE_RATES_TO_USD,
  FALLBACK_RATES_TO_USD,
  convertMoney,
  normalizeCurrencyCode,
  roundMoney,
} from "./money";

export const PAID_ORDER_STATUSES = ["PAID", "DELIVERED", "COMPLETED"] as const;
export const PAID_ORDER_STATUS_SET = new Set<string>(PAID_ORDER_STATUSES);

export { BASELINE_RATES_TO_USD, FALLBACK_RATES_TO_USD };

/**
 * Converts a monetary amount across currencies using the shared single-step rounding math engine.
 */
export function convertCurrencyAmount(
  amount: number,
  fromCurrency: string | null | undefined,
  toCurrency: string,
  rates: Record<string, number> = BASELINE_RATES_TO_USD
): number {
  return convertMoney({
    amount,
    fromCurrency,
    toCurrency,
    rates,
    fallbackRates: BASELINE_RATES_TO_USD,
  });
}

export interface CurrencyRevenueBucket {
  currency: string;
  gross: number;
  net: number;
  count: number;
}

export interface AggregatedCurrencySummary {
  primaryCurrency: string;
  primaryGrossRevenue: number;
  primaryNetRevenue: number;
  primaryPaidOrdersCount: number;
  totalPaidOrdersCount: number;
  currencyTotals: CurrencyRevenueBucket[];
}

export function summarizePaidRevenueByCurrency(
  rows: Array<{
    currency?: string | null;
    gross: number;
    net: number;
    count: number;
  }>,
  defaultCurrency = "USD"
): AggregatedCurrencySummary {
  const bucketMap = new Map<string, CurrencyRevenueBucket>();
  let totalPaidOrdersCount = 0;

  for (const row of rows) {
    const curr = normalizeCurrencyCode(row.currency || defaultCurrency);
    const bucket = bucketMap.get(curr) || { currency: curr, gross: 0, net: 0, count: 0 };
    bucket.gross = roundMoney(bucket.gross + (Number(row.gross) || 0), curr);
    bucket.net = roundMoney(bucket.net + (Number(row.net) || 0), curr);
    bucket.count += Number(row.count) || 0;
    totalPaidOrdersCount += Number(row.count) || 0;
    bucketMap.set(curr, bucket);
  }

  const currencyTotals = Array.from(bucketMap.values()).sort((a, b) => b.count - a.count);
  const primary = currencyTotals[0];

  return {
    primaryCurrency: primary?.currency || normalizeCurrencyCode(defaultCurrency),
    primaryGrossRevenue: primary?.gross ?? 0,
    primaryNetRevenue: primary?.net ?? 0,
    primaryPaidOrdersCount: primary?.count ?? 0,
    totalPaidOrdersCount,
    currencyTotals,
  };
}
