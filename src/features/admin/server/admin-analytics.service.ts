import { prisma } from "@/shared/db";
import { normalizeLocale, toIntlLocale } from "@/shared/i18n/utils/direction";
import { FALLBACK_RATES_TO_USD } from "@/shared/lib/revenue-aggregation";
import { fetchCurrencyRatesRows } from "@/shared/server";
import type { AdminAnalyticsData } from "../types/admin.types";
import {
  addDays,
  fetchActiveSubscriptionMrrRows,
  fetchDailyRevenueRows,
  fetchDailyUserRows,
  mapInvoiceToTransaction,
  MrrRow,
  safeCall,
  sumRecurringMrrRows,
} from "./admin-analytics-metrics.helper";
import {
  buildAnalyticsChartData,
  buildTopCreatorsLeaderboard,
} from "./admin-analytics-builders.helper";

export async function getPlatformAnalyticsData(
  options: { locale?: string } = {}
): Promise<AdminAnalyticsData> {
  const intlLocale = toIntlLocale(normalizeLocale(options.locale));
  const now = new Date();
  const rangeDays = 14;
  const sinceDate = addDays(now, -rangeDays);
  sinceDate.setUTCHours(0, 0, 0, 0);
  const thirtyDaysAgo = addDays(now, -30);
  const sixtyDaysAgo = addDays(now, -60);
  const hasQueryRaw = typeof (prisma as unknown as { $queryRaw?: unknown }).$queryRaw === "function";
  const hasSubMrrSource =
    typeof prisma.userSubscription?.groupBy === "function" ||
    typeof prisma.userSubscription?.findMany === "function";
  const recurringCycleFilter = { OR: [{ billingCycle: null }, { billingCycle: { not: "LIFETIME" } }] };

  const [
    totalUsers, activeUsers, totalLinks, clickAgg, viewAgg, proSubscribersCount, currencyRows,
    currentMrrRows, prevMrrRows, recentClicks, revenueRows, userRows, topViewRows, allOrderRows, bookingOrderRows, recentInvoices,
  ] = await Promise.all([
    safeCall(prisma.user?.count ? () => prisma.user.count({ where: { isDeleted: false } }) : undefined, 0),
    safeCall(prisma.user?.count ? () => prisma.user.count({ where: { isSuspended: false, isDeleted: false } }) : undefined, 0),
    safeCall(prisma.link?.count ? () => prisma.link.count() : undefined, 0),
    safeCall(prisma.dailyLinkStat?.aggregate ? () => prisma.dailyLinkStat.aggregate({ _sum: { clicks: true } }) : undefined, { _sum: { clicks: 0 } }),
    safeCall(prisma.dailyProfileStat?.aggregate ? () => prisma.dailyProfileStat.aggregate({ _sum: { views: true } }) : undefined, { _sum: { views: 0 } }),
    safeCall(prisma.userSubscription?.count ? () => prisma.userSubscription.count({
      where: {
        status: "ACTIVE",
        user: { isDeleted: false },
        OR: [{ billingCycle: "LIFETIME" }, { currentPeriodEnd: { gt: now } }],
        plan: { slug: { not: "free" } },
      },
    }) : undefined, 0),
    fetchCurrencyRatesRows({ activeOnly: true }),
    hasSubMrrSource
      ? safeCall(() => fetchActiveSubscriptionMrrRows(now), [] as MrrRow[])
      : safeCall(prisma.financialInvoice?.groupBy ? () => prisma.financialInvoice.groupBy({ by: ["currency", "billingCycle"], where: { status: "PAID", createdAt: { gte: thirtyDaysAgo }, ...recurringCycleFilter }, _sum: { amountTotal: true } }) : undefined, []),
    safeCall(
      prisma.financialInvoice?.groupBy
        ? () => prisma.financialInvoice.groupBy({
            by: ["currency", "billingCycle"],
            where: {
              status: "PAID",
              createdAt: { gte: sixtyDaysAgo, lt: thirtyDaysAgo },
              ...(hasSubMrrSource ? { planId: { not: null }, billingCycle: { in: ["MONTHLY", "YEARLY"] } } : recurringCycleFilter),
            },
            _sum: { amountTotal: true },
          })
        : undefined,
      []
    ),
    safeCall(prisma.dailyLinkStat?.findMany ? () => prisma.dailyLinkStat.findMany({ where: { date: { gte: sinceDate } } }) : undefined, []),
    safeCall(() => fetchDailyRevenueRows(sinceDate, hasQueryRaw), []),
    safeCall(() => fetchDailyUserRows(sinceDate, hasQueryRaw), []),
    safeCall(prisma.dailyProfileStat?.groupBy ? () => prisma.dailyProfileStat.groupBy({ by: ["username"], _sum: { views: true }, orderBy: { _sum: { views: "desc" } }, take: 10 }) : undefined, []),
    safeCall(prisma.digitalOrder?.groupBy ? () => prisma.digitalOrder.groupBy({ by: ["creatorId", "currency"], where: { status: { in: ["PAID", "DELIVERED", "COMPLETED"] }, isSandbox: false }, _sum: { amount: true } }) : undefined, []),
    safeCall(prisma.appointmentBooking?.findMany ? () => prisma.appointmentBooking.findMany({ where: { status: { in: ["CONFIRMED", "COMPLETED"] }, isSandbox: false }, select: { creatorId: true, amountPaid: true, service: { select: { currency: true } } } }) : undefined, []),
    safeCall(prisma.financialInvoice?.findMany ? () => prisma.financialInvoice.findMany({ take: 10, orderBy: { createdAt: "desc" }, include: { user: { select: { username: true, email: true, profile: { select: { displayName: true } } } } } }) : undefined, []),
  ]);

  const rateMap: Record<string, number> = { ...FALLBACK_RATES_TO_USD };
  for (const c of currencyRows ?? []) {
    if (c?.code && Number(c.exchangeRateToUSD) > 0) rateMap[c.code.toUpperCase()] = Number(c.exchangeRateToUSD);
  }

  const chartData = buildAnalyticsChartData({
    now,
    rangeDays,
    intlLocale,
    recentClicks: recentClicks ?? [],
    revenueRows: revenueRows ?? [],
    userRows: userRows ?? [],
    rateMap,
  });

  const topCreators = await buildTopCreatorsLeaderboard({
    topViewRows: topViewRows ?? [],
    allOrderRows: allOrderRows ?? [],
    bookingOrderRows: bookingOrderRows ?? [],
    rateMap,
  });

  const mrr = sumRecurringMrrRows((currentMrrRows ?? []) as MrrRow[], rateMap);
  const prevMrr = sumRecurringMrrRows((prevMrrRows ?? []) as MrrRow[], rateMap);
  const mrrGrowthRate = prevMrr > 0 ? Math.round(((mrr - prevMrr) / prevMrr) * 100) : mrr > 0 ? 100 : 0;

  return {
    mrr,
    mrrGrowthRate,
    totalUsers: Number(totalUsers ?? 0),
    activeUsers: Number(activeUsers ?? 0),
    proSubscribersCount: Number(proSubscribersCount ?? 0),
    totalPlatformClicks: Number(clickAgg?._sum?.clicks ?? 0),
    totalPlatformViews: Number(viewAgg?._sum?.views ?? 0),
    totalLinks: Number(totalLinks ?? 0),
    chartData,
    topCreators,
    recentTransactions: (recentInvoices ?? []).map(mapInvoiceToTransaction),
  };
}
