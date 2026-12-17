import { prisma } from "@/shared/db";
import type { AdminAnalyticsData, AdminCreatorLeaderboardItem } from "../types/admin.types";
import {
  addDays,
  DayRevenueRow,
  DayUserRow,
  round2,
  safeCall,
  sumByDay,
  toCurrency,
  toIsoDay,
} from "./admin-analytics-metrics.helper";

/** Builds the daily chart series for platform analytics normalized to reportingCurrency. */
export function buildAnalyticsChartData(params: {
  now: Date;
  rangeDays: number;
  intlLocale: string;
  recentClicks: Array<{ date: Date | string; clicks?: number | null }>;
  revenueRows: DayRevenueRow[];
  userRows: DayUserRow[];
  rateMap: Record<string, number>;
  reportingCurrency?: string;
}): AdminAnalyticsData["chartData"] {
  const { now, rangeDays, intlLocale, recentClicks, revenueRows, userRows, rateMap, reportingCurrency = "USD" } = params;
  const clicksMap = sumByDay(recentClicks ?? [], (c) => c.date, (c) => Number(c.clicks ?? 0));
  const revenueMap = sumByDay(
    revenueRows ?? [],
    (r) => ("day" in r ? r.day : r.createdAt),
    (r) => toCurrency("day" in r ? Number(r.total ?? 0) : Number(r._sum?.amountTotal ?? 0), r.currency, rateMap, reportingCurrency),
    reportingCurrency
  );
  const usersMap = sumByDay(
    userRows ?? [],
    (u) => ("day" in u ? u.day : u.createdAt),
    (u) => ("day" in u ? Number(u.count ?? 0) : Number(u._count?._all ?? 0))
  );

  return Array.from({ length: rangeDays }).map((_, i) => {
    const d = addDays(now, -(rangeDays - 1 - i));
    const iso = toIsoDay(d);
    return {
      date: d.toLocaleDateString(intlLocale, { month: "short", day: "numeric", timeZone: "UTC" }),
      revenue: revenueMap.get(iso) ?? 0,
      users: usersMap.get(iso) ?? 0,
      clicks: clicksMap.get(iso) ?? 0,
    };
  });
}

/** Computes top 5 creators leaderboard ranked by base-currency normalized revenue then views. */
export async function buildTopCreatorsLeaderboard(params: {
  topViewRows: Array<{ username: string; _sum?: { views?: number | null } }>;
  allOrderRows: Array<{ creatorId: string; currency?: string; _sum?: { amount?: number | null } }>;
  bookingOrderRows: Array<{ creatorId: string; amountPaid?: number | null; currency?: string | null; service?: { currency?: string | null } | null }>;
  rateMap: Record<string, number>;
  reportingCurrency?: string;
  includeSeeded?: boolean;
}): Promise<AdminCreatorLeaderboardItem[]> {
  const { topViewRows, allOrderRows, bookingOrderRows, rateMap, reportingCurrency = "USD", includeSeeded = false } = params;
  const creatorViewsMap = new Map((topViewRows ?? []).map((r) => [r.username, Number(r._sum?.views ?? 0)]));
  const creatorRevMap = new Map<string, number>();

  for (const r of allOrderRows ?? []) {
    const rev = toCurrency(Number(r._sum?.amount ?? 0), r.currency, rateMap, reportingCurrency);
    creatorRevMap.set(r.creatorId, round2((creatorRevMap.get(r.creatorId) ?? 0) + rev, reportingCurrency));
  }
  for (const b of bookingOrderRows ?? []) {
    const rev = toCurrency(Number(b.amountPaid ?? 0), b.currency || b.service?.currency, rateMap, reportingCurrency);
    creatorRevMap.set(b.creatorId, round2((creatorRevMap.get(b.creatorId) ?? 0) + rev, reportingCurrency));
  }

  const topRevIds = [...creatorRevMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([id]) => id);
  const topViewUsernames = (topViewRows ?? []).map((r) => r.username).filter(Boolean);
  const candidateOr = [
    ...(topRevIds.length > 0 ? [{ id: { in: topRevIds } }] : []),
    ...(topViewUsernames.length > 0 ? [{ username: { in: topViewUsernames } }] : []),
  ];
  const seededFilter = includeSeeded ? {} : { isSeeded: false };

  const creators = await safeCall(
    prisma.user?.findMany
      ? candidateOr.length > 0
        ? () => prisma.user.findMany({ where: { isDeleted: false, ...seededFilter, OR: candidateOr }, include: { profile: true, _count: { select: { links: true } } } })
        : () => prisma.user.findMany({ where: { isDeleted: false, ...seededFilter }, take: 5, orderBy: { createdAt: "desc" }, include: { profile: true, _count: { select: { links: true } } } })
      : undefined,
    []
  );

  const missingUsernames = (creators ?? []).map((c) => c.username).filter((u) => u && !creatorViewsMap.has(u));
  if (missingUsernames.length > 0) {
    const extraViews = await safeCall(
      prisma.dailyProfileStat?.groupBy
        ? () => prisma.dailyProfileStat.groupBy({
            by: ["username"],
            where: { username: { in: missingUsernames }, ...(includeSeeded ? {} : { isSeeded: false }) },
            _sum: { views: true },
          })
        : undefined,
      []
    );
    for (const r of extraViews ?? []) creatorViewsMap.set(r.username, Number(r._sum?.views ?? 0));
  }

  return (creators ?? [])
    .map((c) => ({
      id: c.id,
      username: c.username,
      displayName: c.profile?.displayName ?? c.username,
      avatarUrl: c.profile?.avatarUrl ?? undefined,
      linksCount: c._count?.links ?? 0,
      viewsCount: creatorViewsMap.get(c.username) ?? 0,
      revenue: creatorRevMap.get(c.id) ?? 0,
    }))
    .sort((a, b) => b.revenue - a.revenue || b.viewsCount - a.viewsCount)
    .slice(0, 5);
}
