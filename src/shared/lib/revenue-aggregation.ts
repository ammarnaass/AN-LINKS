export const PAID_ORDER_STATUSES = ["PAID", "DELIVERED", "COMPLETED"] as const;
export const PAID_ORDER_STATUS_SET = new Set<string>(PAID_ORDER_STATUSES);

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

export function convertCurrencyAmount(
  amount: number,
  fromCurrency: string | null | undefined,
  toCurrency: string,
  rates: Record<string, number> = BASELINE_RATES_TO_USD
): number {
  const val = Number(amount) || 0;
  if (!val) return 0;
  const fromCode = (fromCurrency || "SAR").toUpperCase();
  const toCode = (toCurrency || "SAR").toUpperCase();
  if (fromCode === toCode) return Math.round(val * 100) / 100;

  const fromRate = rates[fromCode] > 0 ? rates[fromCode] : BASELINE_RATES_TO_USD[fromCode];
  const toRate = rates[toCode] > 0 ? rates[toCode] : BASELINE_RATES_TO_USD[toCode];
  if (!(fromRate > 0) || !(toRate > 0)) return Math.round(val * 100) / 100;
  return Math.round(((val / fromRate) * toRate) * 100) / 100;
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
  }>
): AggregatedCurrencySummary {
  const bucketMap = new Map<string, CurrencyRevenueBucket>();
  let totalPaidOrdersCount = 0;

  for (const row of rows) {
    const curr = (row.currency || "SAR").toUpperCase();
    const bucket = bucketMap.get(curr) || { currency: curr, gross: 0, net: 0, count: 0 };
    bucket.gross = Math.round((bucket.gross + (Number(row.gross) || 0)) * 100) / 100;
    bucket.net = Math.round((bucket.net + (Number(row.net) || 0)) * 100) / 100;
    bucket.count += Number(row.count) || 0;
    totalPaidOrdersCount += Number(row.count) || 0;
    bucketMap.set(curr, bucket);
  }

  const currencyTotals = Array.from(bucketMap.values()).sort((a, b) => b.count - a.count);
  const primary = currencyTotals[0];

  return {
    primaryCurrency: primary?.currency || "SAR",
    primaryGrossRevenue: primary?.gross ?? 0,
    primaryNetRevenue: primary?.net ?? 0,
    primaryPaidOrdersCount: primary?.count ?? 0,
    totalPaidOrdersCount,
    currencyTotals,
  };
}
