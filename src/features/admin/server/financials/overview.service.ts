import { prisma } from "@/shared/db";
import { FALLBACK_RATES_TO_USD } from "@/features/subscriptions/services/live-exchange-rates.service";
import { round2, toSar } from "../admin-analytics-metrics.helper";
import type { FinancialOverviewStats } from "../../types/admin.types";

/**
 * Computes high-level counts and currency-normalized SAR paid revenue for the admin financial dashboard.
 */
export async function getFinancialOverview(): Promise<FinancialOverviewStats> {
  const hasGroupBy = typeof prisma.financialInvoice?.groupBy === "function";
  const hasCurrencyFindMany = typeof prisma.currencyConfig?.findMany === "function";

  const [
    totalGateways,
    activeGateways,
    totalPlans,
    totalCurrencies,
    totalCoupons,
    totalInvoices,
    currencyRows,
    paidGroupsOrAggregate,
  ] = await Promise.all([
    prisma.paymentGateway.count(),
    prisma.paymentGateway.count({ where: { isEnabled: true } }),
    prisma.subscriptionPlan.count(),
    prisma.currencyConfig.count(),
    prisma.promotionCoupon.count(),
    prisma.financialInvoice.count(),
    hasCurrencyFindMany
      ? prisma.currencyConfig.findMany({
          where: { isActive: true },
          select: { code: true, exchangeRateToUSD: true },
        })
      : Promise.resolve([]),
    hasGroupBy
      ? prisma.financialInvoice.groupBy({
          by: ["currency"],
          where: { status: "PAID" },
          _sum: { amountTotal: true },
        })
      : prisma.financialInvoice.aggregate({
          _sum: { amountTotal: true },
          where: { status: "PAID" },
        }),
  ]);

  let totalRevenue = 0;
  if (Array.isArray(paidGroupsOrAggregate)) {
    const rateMap: Record<string, number> = { ...FALLBACK_RATES_TO_USD };
    for (const row of currencyRows ?? []) {
      if (row?.code && Number(row.exchangeRateToUSD) > 0) {
        rateMap[row.code.toUpperCase()] = Number(row.exchangeRateToUSD);
      }
    }
    for (const group of paidGroupsOrAggregate) {
      totalRevenue = round2(
        totalRevenue + toSar(Number(group._sum?.amountTotal ?? 0), group.currency, rateMap)
      );
    }
  } else {
    totalRevenue = paidGroupsOrAggregate?._sum?.amountTotal ?? 0;
  }

  return {
    totalGateways,
    activeGateways,
    totalPlans,
    totalCurrencies,
    totalCoupons,
    totalInvoices,
    totalRevenue,
  };
}
