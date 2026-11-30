export const PAID_ORDER_STATUSES = ["PAID", "DELIVERED", "COMPLETED"] as const;
export const PAID_ORDER_STATUS_SET = new Set<string>(PAID_ORDER_STATUSES);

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
