import { prisma } from "@/shared/db";
import { normalizeLocale, toIntlLocale } from "@/shared/i18n/utils/direction";
import { getActiveCurrencyCatalog } from "@/shared/server/currency-catalog.server";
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
  options: { locale?: string; includeSandbox?: boolean; includeSeeded?: boolean } = {}
): Promise<AdminAnalyticsData> {
  const intlLocale = toIntlLocale(normalizeLocale(options.locale));
  const includeSandbox = Boolean(options.includeSandbox);
  const includeSeeded = Boolean(options.includeSeeded);
  const sandboxWhere = includeSandbox ? {} : { isSandbox: false };
  const seededWhere = includeSeeded ? {} : { isSeeded: false };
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
    totalUsers, activeUsers, totalLinks, clickAgg, viewAgg, proSubscribersCount, catalog,
    currentMrrRows, prevMrrRows, recentClicks, revenueRows, userRows, topViewRows, allOrderRows, bookingOrderRows, recentInvoices,
  ] = await Promise.all([
    safeCall(prisma.user?.count ? () => prisma.user.count({ where: { isDeleted: false, ...seededWhere } }) : undefined, 0),
    safeCall(prisma.user?.count ? () => prisma.user.count({ where: { isSuspended: false, isDeleted: false, ...seededWhere } }) : undefined, 0),
    safeCall(prisma.link?.count ? () => prisma.link.count({ where: includeSeeded ? undefined : { user: { isDeleted: false, isSeeded: false } } }) : undefined, 0),
    safeCall(prisma.dailyLinkStat?.aggregate ? () => prisma.dailyLinkStat.aggregate({ where: seededWhere, _sum: { clicks: true } }) : undefined, { _sum: { clicks: 0 } }),
    safeCall(prisma.dailyProfileStat?.aggregate ? () => prisma.dailyProfileStat.aggregate({ where: seededWhere, _sum: { views: true } }) : undefined, { _sum: { views: 0 } }),
    safeCall(prisma.userSubscription?.count ? () => prisma.userSubscription.count({
      where: {
        status: { in: ["ACTIVE", "TRIAL"] },
        ...sandboxWhere,
        user: { isDeleted: false, ...seededWhere },
        OR: [{ billingCycle: "LIFETIME" }, { currentPeriodEnd: { gt: now } }],
        plan: { slug: { not: "free" } },
      },
    }) : undefined, 0),
    getActiveCurrencyCatalog(),
    hasSubMrrSource
      ? safeCall(() => fetchActiveSubscriptionMrrRows(now, includeSandbox, includeSeeded), [] as MrrRow[])
      : safeCall(prisma.financialInvoice?.groupBy ? () => prisma.financialInvoice.groupBy({ by: ["currency", "billingCycle"], where: { status: "PAID", ...sandboxWhere, createdAt: { gte: thirtyDaysAgo }, ...recurringCycleFilter }, _sum: { amountTotal: true } }) : undefined, []),
    safeCall(
      prisma.financialInvoice?.groupBy
        ? () => prisma.financialInvoice.groupBy({
            by: ["currency", "billingCycle"],
            where: {
              status: "PAID",
              ...sandboxWhere,
              createdAt: { gte: sixtyDaysAgo, lt: thirtyDaysAgo },
              ...(hasSubMrrSource ? { planId: { not: null }, billingCycle: { in: ["MONTHLY", "YEARLY"] } } : recurringCycleFilter),
            },
            _sum: { amountTotal: true },
          })
        : undefined,
      []
    ),
    safeCall(prisma.dailyLinkStat?.findMany ? () => prisma.dailyLinkStat.findMany({ where: { date: { gte: sinceDate }, ...seededWhere } }) : undefined, []),
    safeCall(() => fetchDailyRevenueRows(sinceDate, hasQueryRaw, includeSandbox), []),
    safeCall(() => fetchDailyUserRows(sinceDate, hasQueryRaw, includeSeeded), []),
    safeCall(prisma.dailyProfileStat?.groupBy ? () => prisma.dailyProfileStat.groupBy({ by: ["username"], where: seededWhere, _sum: { views: true }, orderBy: { _sum: { views: "desc" } }, take: 10 }) : undefined, []),
    safeCall(prisma.digitalOrder?.groupBy ? () => prisma.digitalOrder.groupBy({ by: ["creatorId", "currency"], where: { status: { in: ["PAID", "DELIVERED", "COMPLETED"] }, ...sandboxWhere }, _sum: { amount: true } }) : undefined, []),
    safeCall(prisma.appointmentBooking?.findMany ? () => prisma.appointmentBooking.findMany({ where: { status: { in: ["CONFIRMED", "COMPLETED"] }, ...sandboxWhere }, select: { creatorId: true, amountPaid: true, currency: true, service: { select: { currency: true } } } }) : undefined, []),
    safeCall(prisma.financialInvoice?.findMany ? () => prisma.financialInvoice.findMany({ where: sandboxWhere, take: 10, orderBy: { createdAt: "desc" }, include: { user: { select: { username: true, email: true, profile: { select: { displayName: true } } } } } }) : undefined, []),
  ]);

  const reportingCurrency = catalog.baseCurrency;
  const rateMap = catalog.numericRateMap;

  const chartData = buildAnalyticsChartData({
    now,
    rangeDays,
    intlLocale,
    recentClicks: recentClicks ?? [],
    revenueRows: revenueRows ?? [],
    userRows: userRows ?? [],
    rateMap,
    reportingCurrency,
  });

  const topCreators = await buildTopCreatorsLeaderboard({
    topViewRows: topViewRows ?? [],
    allOrderRows: allOrderRows ?? [],
    bookingOrderRows: bookingOrderRows ?? [],
    rateMap,
    reportingCurrency,
    includeSeeded,
  });

  const mrr = sumRecurringMrrRows((currentMrrRows ?? []) as MrrRow[], rateMap, reportingCurrency);
  const prevMrr = sumRecurringMrrRows((prevMrrRows ?? []) as MrrRow[], rateMap, reportingCurrency);
  const mrrGrowthRate: number | null =
    prevMrr > 0 ? Math.round(((mrr - prevMrr) / prevMrr) * 100) : null;

  return {
    mrr,
    mrrGrowthRate,
    reportingCurrency,
    includesDemoData: includeSandbox || includeSeeded,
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
