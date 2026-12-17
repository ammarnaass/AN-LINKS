import { prisma } from "@/shared/db";
import { BASELINE_RATES_TO_USD, convertMoney, roundMoney } from "@/shared/lib/money";
import { getActiveCurrencyCatalog } from "@/shared/server/currency-catalog.server";
import type { FinancialOverviewStats } from "../../types/admin.types";

/**
 * Computes high-level counts and paid revenue normalized to the platform's official `isBaseCurrency`.
 */
export async function getFinancialOverview(
  options: { includeSandbox?: boolean } = {}
): Promise<FinancialOverviewStats> {
  const hasGroupBy = typeof prisma.financialInvoice?.groupBy === "function";
  const paidWhere = options.includeSandbox
    ? { status: "PAID" }
    : { status: "PAID", isSandbox: false };

  const [
    totalGateways,
    activeGateways,
    totalPlans,
    totalCurrencies,
    totalCoupons,
    totalInvoices,
    catalog,
    paidGroupsOrAggregate,
  ] = await Promise.all([
    prisma.paymentGateway.count(),
    prisma.paymentGateway.count({ where: { isEnabled: true } }),
    prisma.subscriptionPlan.count(),
    prisma.currencyConfig.count(),
    prisma.promotionCoupon.count(),
    prisma.financialInvoice.count(options.includeSandbox ? undefined : { where: { isSandbox: false } }),
    getActiveCurrencyCatalog(),
    hasGroupBy
      ? prisma.financialInvoice.groupBy({
          by: ["currency"],
          where: paidWhere,
          _sum: { amountTotal: true },
        })
      : prisma.financialInvoice.aggregate({
          _sum: { amountTotal: true },
          where: paidWhere,
        }),
  ]);

  const reportingCurrency = catalog.baseCurrency;
  let totalRevenue = 0;

  if (Array.isArray(paidGroupsOrAggregate)) {
    for (const group of paidGroupsOrAggregate) {
      const converted = convertMoney({
        amount: Number(group._sum?.amountTotal ?? 0),
        fromCurrency: group.currency,
        toCurrency: reportingCurrency,
        specs: catalog.rateMap,
        rates: catalog.numericRateMap,
        fallbackRates: BASELINE_RATES_TO_USD,
      });
      totalRevenue = roundMoney(totalRevenue + converted, reportingCurrency);
    }
  } else {
    totalRevenue = convertMoney({
      amount: paidGroupsOrAggregate?._sum?.amountTotal ?? 0,
      fromCurrency: reportingCurrency,
      toCurrency: reportingCurrency,
      specs: catalog.rateMap,
      rates: catalog.numericRateMap,
      fallbackRates: BASELINE_RATES_TO_USD,
    });
  }

  return {
    totalGateways,
    activeGateways,
    totalPlans,
    totalCurrencies,
    totalCoupons,
    totalInvoices,
    totalRevenue,
    reportingCurrency,
  };
}
