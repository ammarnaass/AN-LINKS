import { BASELINE_RATES_TO_USD, convertMoney, roundMoney } from "@/shared/lib/money";
import { summarizePaidRevenueByCurrency } from "@/shared/lib/revenue-aggregation";
import type { CreatorRevenueFunnel, UtmRevenueSource } from "../types/analytics.types";

export interface RevenueSourceRow {
  currency?: string | null;
  utmSource?: string | null;
  gross: number;
  net: number;
  count: number;
}

/** Aggregate normalized revenue, UTM attribution, conversion rate, and view growth for a creator. */
export function buildRevenueFunnelSummary(params: {
  allRevenueRows: RevenueSourceRow[];
  currencyRows: Array<{ code?: string; exchangeRateToUSD?: unknown; isBaseCurrency?: boolean }>;
  currentViews: number;
  prevViewsTotal: number;
}): CreatorRevenueFunnel {
  const { allRevenueRows, currencyRows, currentViews, prevViewsTotal } = params;
  const rateMap: Record<string, number> = { ...BASELINE_RATES_TO_USD };
  let baseFallbackCurrency = "USD";
  for (const cfg of Array.isArray(currencyRows) ? currencyRows : []) {
    if (cfg?.isBaseCurrency && cfg?.code) {
      baseFallbackCurrency = cfg.code.toUpperCase();
    }
    if (cfg?.code && Number(cfg.exchangeRateToUSD) > 0) {
      rateMap[cfg.code.toUpperCase()] = Number(cfg.exchangeRateToUSD);
    }
  }

  const currSummary = summarizePaidRevenueByCurrency(allRevenueRows, baseFallbackCurrency);
  const primaryCurrency = currSummary.primaryCurrency;
  const utmMap = new Map<string, { revenue: number; orders: number }>();
  let normalizedGrossTotal = 0;
  let normalizedNetTotal = 0;

  for (const row of allRevenueRows) {
    const srcCurr = row.currency || primaryCurrency;
    const normalizedGross = convertMoney({
      amount: row.gross,
      fromCurrency: srcCurr,
      toCurrency: primaryCurrency,
      rates: rateMap,
      fallbackRates: BASELINE_RATES_TO_USD,
    });
    const normalizedNet = convertMoney({
      amount: row.net,
      fromCurrency: srcCurr,
      toCurrency: primaryCurrency,
      rates: rateMap,
      fallbackRates: BASELINE_RATES_TO_USD,
    });
    normalizedGrossTotal += normalizedGross;
    normalizedNetTotal += normalizedNet;

    const sourceKey = row.utmSource?.trim() || "مباشر";
    const existing = utmMap.get(sourceKey) ?? { revenue: 0, orders: 0 };
    existing.revenue += normalizedGross;
    existing.orders += row.count;
    utmMap.set(sourceKey, existing);
  }

  const paidOrdersCount = currSummary.totalPaidOrdersCount;
  const conversionRatePct = currentViews > 0 ? Math.round((paidOrdersCount / currentViews) * 1000) / 10 : 0;
  const viewsGrowthPct =
    prevViewsTotal > 0
      ? Math.round(((currentViews - prevViewsTotal) / prevViewsTotal) * 1000) / 10
      : currentViews > 0
        ? 100
        : 0;

  const utmBreakdown: UtmRevenueSource[] = Array.from(utmMap.entries())
    .map(([source, data]) => ({
      source,
      revenue: roundMoney(data.revenue, primaryCurrency),
      orders: data.orders,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  return {
    grossRevenue: roundMoney(normalizedGrossTotal, primaryCurrency),
    netRevenue: roundMoney(normalizedNetTotal, primaryCurrency),
    primaryCurrency,
    currencyTotals: currSummary.currencyTotals,
    paidOrdersCount,
    conversionRatePct,
    viewsGrowthPct,
    utmBreakdown,
  };
}
