import { prisma } from "@/shared/db";
import { FALLBACK_RATES_TO_USD } from "@/features/subscriptions/services/live-exchange-rates.service";
import type { AdminAnalyticsData, AdminCreatorLeaderboardItem, AdminTransaction, GatewayId } from "../types/admin.types";

const safeCall = <T>(fn: (() => Promise<T>) | undefined, fallback: T): Promise<T> =>
  typeof fn === "function" ? Promise.resolve().then(fn).catch(() => fallback) : Promise.resolve(fallback);

const round2 = (n: number) => Math.round(n * 100) / 100;

const toIsoDay = (value: Date | string | null | undefined): string => {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
};

const addDays = (base: Date, delta: number): Date => {
  const next = new Date(base);
  next.setUTCDate(next.getUTCDate() + delta);
  return next;
};

function toSar(amount: number, currency: string | null | undefined, rates: Record<string, number>): number {
  const code = (currency || "SAR").toUpperCase();
  const rounded = round2(amount);
  if (!rounded || code === "SAR") return rounded;
  const sarRate = rates.SAR > 0 ? rates.SAR : FALLBACK_RATES_TO_USD.SAR;
  const srcRate = rates[code];
  return srcRate > 0 ? round2((amount / srcRate) * sarRate) : rounded;
}

function sumByDay<T>(rows: T[], getDate: (r: T) => Date | string | null | undefined, getVal: (r: T) => number) {
  const map = new Map<string, number>();
  for (const row of rows) {
    const key = toIsoDay(getDate(row));
    if (key) map.set(key, round2((map.get(key) ?? 0) + getVal(row)));
  }
  return map;
}

type RawInvoice = {
  id: string; invoiceNumber: string; amountTotal: number; currency: string;
  gatewayCode: string; billingCycle?: string | null; status: string; createdAt: Date | string;
  user?: { username?: string | null; email?: string | null; profile?: { displayName?: string | null } | null } | null;
};

function mapInvoiceToTransaction(inv: RawInvoice): AdminTransaction {
  return {
    id: inv.id, transactionNumber: inv.invoiceNumber,
    customerName: inv.user?.profile?.displayName || inv.user?.username || "Unknown",
    customerEmail: inv.user?.email || "",
    amount: Number(inv.amountTotal ?? 0), currency: inv.currency, gateway: inv.gatewayCode as GatewayId,
    plan: inv.billingCycle === "YEARLY" ? "PRO_YEARLY" : "PRO_MONTHLY",
    status: inv.status === "PAID" ? "COMPLETED" : inv.status === "REFUNDED" ? "REFUNDED" : "PENDING",
    createdAt: inv.createdAt instanceof Date ? inv.createdAt.toISOString() : String(inv.createdAt),
  };
}

type MrrRow = {
  currency?: string | null;
  billingCycle?: string | null;
  _sum?: { amountTotal?: number | null };
};

function sumRecurringMrrRows(rows: MrrRow[], rateMap: Record<string, number>): number {
  let total = 0;
  for (const r of rows) {
    const cycle = String(r.billingCycle || "").toUpperCase();
    if (cycle === "LIFETIME") continue;
    const sar = toSar(Number(r._sum?.amountTotal ?? 0), r.currency, rateMap);
    total += cycle === "YEARLY" ? sar / 12 : sar;
  }
  return round2(total);
}

type DayRevenueRow =
  | { day: string; currency: string; total: number }
  | { createdAt: Date | string; currency?: string | null; _sum?: { amountTotal?: number | null } };

type DayUserRow =
  | { day: string; count: number }
  | { createdAt: Date | string; _count?: { _all?: number | null } };

async function fetchDailyRevenueRows(sinceDate: Date, hasQueryRaw: boolean): Promise<DayRevenueRow[]> {
  if (hasQueryRaw) {
    return prisma.$queryRaw<Array<{ day: string; currency: string; total: number }>>`
      SELECT TO_CHAR("createdAt", 'YYYY-MM-DD') AS day, "currency", COALESCE(SUM("amountTotal"), 0)::float AS total
      FROM "FinancialInvoice" WHERE "status" = 'PAID' AND "createdAt" >= ${sinceDate}
      GROUP BY TO_CHAR("createdAt", 'YYYY-MM-DD'), "currency"`;
  }
  if (!prisma.financialInvoice?.groupBy) return [];
  const rows = await prisma.financialInvoice.groupBy({
    by: ["createdAt", "currency"],
    where: { status: "PAID", createdAt: { gte: sinceDate } },
    _sum: { amountTotal: true },
  });
  return rows as DayRevenueRow[];
}

async function fetchDailyUserRows(sinceDate: Date, hasQueryRaw: boolean): Promise<DayUserRow[]> {
  if (hasQueryRaw) {
    return prisma.$queryRaw<Array<{ day: string; count: number }>>`
      SELECT TO_CHAR("createdAt", 'YYYY-MM-DD') AS day, COUNT(*)::int AS count
      FROM "User" WHERE "createdAt" >= ${sinceDate}
      GROUP BY TO_CHAR("createdAt", 'YYYY-MM-DD')`;
  }
  if (!prisma.user?.groupBy) return [];
  const rows = await prisma.user.groupBy({
    by: ["createdAt"],
    where: { createdAt: { gte: sinceDate } },
    _count: { _all: true },
  });
  return rows as DayUserRow[];
}

export async function getPlatformAnalyticsData(): Promise<AdminAnalyticsData> {
  const now = new Date();
  const rangeDays = 14;
  const sinceDate = addDays(now, -rangeDays);
  const thirtyDaysAgo = addDays(now, -30);
  const sixtyDaysAgo = addDays(now, -60);
  const hasQueryRaw = typeof (prisma as unknown as { $queryRaw?: unknown }).$queryRaw === "function";
  const recurringCycleFilter = { OR: [{ billingCycle: null }, { billingCycle: { not: "LIFETIME" } }] };

  const [
    totalUsers, activeUsers, totalLinks, clickAgg, viewAgg, proSubscribersCount, currencyRows,
    currentMrrRows, prevMrrRows, recentClicks, revenueRows, userRows, topViewRows, allOrderRows, recentInvoices,
  ] = await Promise.all([
    safeCall(prisma.user?.count ? () => prisma.user.count() : undefined, 0),
    safeCall(prisma.user?.count ? () => prisma.user.count({ where: { isSuspended: false } }) : undefined, 0),
    safeCall(prisma.link?.count ? () => prisma.link.count() : undefined, 0),
    safeCall(prisma.dailyLinkStat?.aggregate ? () => prisma.dailyLinkStat.aggregate({ _sum: { clicks: true } }) : undefined, { _sum: { clicks: 0 } }),
    safeCall(prisma.dailyProfileStat?.aggregate ? () => prisma.dailyProfileStat.aggregate({ _sum: { views: true } }) : undefined, { _sum: { views: 0 } }),
    safeCall(prisma.userSubscription?.count ? () => prisma.userSubscription.count({
      where: { status: "ACTIVE", OR: [{ billingCycle: "LIFETIME" }, { currentPeriodEnd: { gt: now } }], plan: { slug: { not: "free" } } },
    }) : undefined, 0),
    safeCall(prisma.currencyConfig?.findMany ? () => prisma.currencyConfig.findMany({ where: { isActive: true }, select: { code: true, exchangeRateToUSD: true } }) : undefined, []),
    safeCall(prisma.financialInvoice?.groupBy ? () => prisma.financialInvoice.groupBy({ by: ["currency", "billingCycle"], where: { status: "PAID", createdAt: { gte: thirtyDaysAgo }, ...recurringCycleFilter }, _sum: { amountTotal: true } }) : undefined, []),
    safeCall(prisma.financialInvoice?.groupBy ? () => prisma.financialInvoice.groupBy({ by: ["currency", "billingCycle"], where: { status: "PAID", createdAt: { gte: sixtyDaysAgo, lt: thirtyDaysAgo }, ...recurringCycleFilter }, _sum: { amountTotal: true } }) : undefined, []),
    safeCall(prisma.dailyLinkStat?.findMany ? () => prisma.dailyLinkStat.findMany({ where: { date: { gte: sinceDate } } }) : undefined, []),
    safeCall(() => fetchDailyRevenueRows(sinceDate, hasQueryRaw), []),
    safeCall(() => fetchDailyUserRows(sinceDate, hasQueryRaw), []),
    safeCall(prisma.dailyProfileStat?.groupBy ? () => prisma.dailyProfileStat.groupBy({ by: ["username"], _sum: { views: true }, orderBy: { _sum: { views: "desc" } }, take: 10 }) : undefined, []),
    safeCall(prisma.digitalOrder?.groupBy ? () => prisma.digitalOrder.groupBy({ by: ["creatorId", "currency"], where: { status: { in: ["PAID", "DELIVERED", "COMPLETED"] }, isSandbox: false }, _sum: { amount: true } }) : undefined, []),
    safeCall(prisma.financialInvoice?.findMany ? () => prisma.financialInvoice.findMany({ take: 10, orderBy: { createdAt: "desc" }, include: { user: { select: { username: true, email: true, profile: { select: { displayName: true } } } } } }) : undefined, []),
  ]);

  const rateMap: Record<string, number> = { ...FALLBACK_RATES_TO_USD };
  for (const c of currencyRows ?? []) {
    if (c?.code && Number(c.exchangeRateToUSD) > 0) rateMap[c.code.toUpperCase()] = Number(c.exchangeRateToUSD);
  }

  const clicksMap = sumByDay(recentClicks ?? [], (c) => c.date, (c) => Number(c.clicks ?? 0));
  const revenueMap = sumByDay(
    revenueRows ?? [],
    (r) => ("day" in r ? r.day : r.createdAt),
    (r) => toSar("day" in r ? Number(r.total ?? 0) : Number(r._sum?.amountTotal ?? 0), r.currency, rateMap)
  );
  const usersMap = sumByDay(
    userRows ?? [],
    (u) => ("day" in u ? u.day : u.createdAt),
    (u) => ("day" in u ? Number(u.count ?? 0) : Number(u._count?._all ?? 0))
  );

  const chartData = Array.from({ length: rangeDays }).map((_, i) => {
    const d = addDays(now, -(rangeDays - 1 - i));
    const iso = toIsoDay(d);
    return {
      date: d.toLocaleDateString("ar-SA", { month: "short", day: "numeric", timeZone: "UTC" }),
      revenue: revenueMap.get(iso) ?? 0,
      users: usersMap.get(iso) ?? 0,
      clicks: clicksMap.get(iso) ?? 0,
    };
  });

  const creatorViewsMap = new Map((topViewRows ?? []).map((r) => [r.username, Number(r._sum?.views ?? 0)]));
  const creatorRevMap = new Map<string, number>();
  for (const r of allOrderRows ?? []) {
    const rev = toSar(Number(r._sum?.amount ?? 0), (r as { currency?: string }).currency, rateMap);
    creatorRevMap.set(r.creatorId, round2((creatorRevMap.get(r.creatorId) ?? 0) + rev));
  }

  const topRevIds = [...creatorRevMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([id]) => id);
  const topViewUsernames = (topViewRows ?? []).map((r) => r.username).filter(Boolean);
  const candidateOr = [
    ...(topRevIds.length > 0 ? [{ id: { in: topRevIds } }] : []),
    ...(topViewUsernames.length > 0 ? [{ username: { in: topViewUsernames } }] : []),
  ];

  const creators = await safeCall(
    prisma.user?.findMany
      ? candidateOr.length > 0
        ? () => prisma.user.findMany({ where: { OR: candidateOr }, include: { profile: true, _count: { select: { links: true } } } })
        : () => prisma.user.findMany({ take: 5, orderBy: { createdAt: "desc" }, include: { profile: true, _count: { select: { links: true } } } })
      : undefined,
    []
  );

  const missingUsernames = (creators ?? []).map((c) => c.username).filter((u) => u && !creatorViewsMap.has(u));
  if (missingUsernames.length > 0) {
    const extraViews = await safeCall(
      prisma.dailyProfileStat?.groupBy ? () => prisma.dailyProfileStat.groupBy({ by: ["username"], where: { username: { in: missingUsernames } }, _sum: { views: true } }) : undefined,
      []
    );
    for (const r of extraViews ?? []) creatorViewsMap.set(r.username, Number(r._sum?.views ?? 0));
  }

  const topCreators: AdminCreatorLeaderboardItem[] = (creators ?? [])
    .map((c) => ({
      id: c.id, username: c.username, displayName: c.profile?.displayName ?? c.username,
      avatarUrl: c.profile?.avatarUrl ?? undefined, linksCount: c._count?.links ?? 0,
      viewsCount: creatorViewsMap.get(c.username) ?? 0, revenue: creatorRevMap.get(c.id) ?? 0,
    }))
    .sort((a, b) => b.viewsCount - a.viewsCount || b.revenue - a.revenue)
    .slice(0, 5);

  const mrr = sumRecurringMrrRows((currentMrrRows ?? []) as MrrRow[], rateMap);
  const prevMrr = sumRecurringMrrRows((prevMrrRows ?? []) as MrrRow[], rateMap);
  const mrrGrowthRate = prevMrr > 0 ? Math.round(((mrr - prevMrr) / prevMrr) * 100) : mrr > 0 ? 100 : 0;

  return {
    mrr, mrrGrowthRate,
    totalUsers: Number(totalUsers ?? 0), activeUsers: Number(activeUsers ?? 0),
    proSubscribersCount: Number(proSubscribersCount ?? 0),
    totalPlatformClicks: Number(clickAgg?._sum?.clicks ?? 0),
    totalPlatformViews: Number(viewAgg?._sum?.views ?? 0),
    totalLinks: Number(totalLinks ?? 0),
    chartData, topCreators,
    recentTransactions: (recentInvoices ?? []).map(mapInvoiceToTransaction),
  };
}
