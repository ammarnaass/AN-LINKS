import { prisma } from "@/shared/db";
import type { AdminAnalyticsData, AdminCreatorLeaderboardItem, AdminTransaction, GatewayId } from "../types/admin.types";

const safeCall = <T>(fn: (() => Promise<T>) | undefined, fallback: T): Promise<T> =>
  typeof fn === "function" ? fn() : Promise.resolve(fallback);

const toIsoDay = (value: Date | string | null | undefined): string => {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
};

const addDays = (base: Date, delta: number): Date => {
  const next = new Date(base);
  next.setDate(next.getDate() + delta);
  return next;
};

function sumByDay<T>(rows: T[], getDate: (r: T) => Date | string | null | undefined, getVal: (r: T) => number) {
  const map = new Map<string, number>();
  for (const row of rows) {
    const key = toIsoDay(getDate(row));
    if (key) map.set(key, (map.get(key) ?? 0) + getVal(row));
  }
  return map;
}

type RawInvoice = {
  id: string;
  invoiceNumber: string;
  amountTotal: number;
  currency: string;
  gatewayCode: string;
  billingCycle?: string | null;
  status: string;
  createdAt: Date | string;
  user?: { username?: string | null; email?: string | null; profile?: { displayName?: string | null } | null } | null;
};

function mapInvoiceToTransaction(inv: RawInvoice): AdminTransaction {
  return {
    id: inv.id,
    transactionNumber: inv.invoiceNumber,
    customerName: inv.user?.profile?.displayName || inv.user?.username || "Unknown",
    customerEmail: inv.user?.email || "",
    amount: Number(inv.amountTotal ?? 0),
    currency: inv.currency,
    gateway: inv.gatewayCode as GatewayId,
    plan: inv.billingCycle === "YEARLY" ? "PRO_YEARLY" : "PRO_MONTHLY",
    status: inv.status === "PAID" ? "COMPLETED" : inv.status === "REFUNDED" ? "REFUNDED" : "PENDING",
    createdAt: inv.createdAt instanceof Date ? inv.createdAt.toISOString() : String(inv.createdAt),
  };
}

export async function getPlatformAnalyticsData(): Promise<AdminAnalyticsData> {
  const now = new Date();
  const rangeDays = 14;
  const sinceDate = addDays(now, -rangeDays);
  const thirtyDaysAgo = addDays(now, -30);
  const sixtyDaysAgo = addDays(now, -60);

  const [
    totalUsers, activeUsers, totalLinks, clickAgg, viewAgg, proSubscribersCount,
    currentMrrAgg, prevMrrAgg, recentClicks, revenueRows, userRows, creators, recentInvoices,
  ] = await Promise.all([
    safeCall(prisma.user?.count ? () => prisma.user.count() : undefined, 0),
    safeCall(prisma.user?.count ? () => prisma.user.count({ where: { isSuspended: false } }) : undefined, 0),
    safeCall(prisma.link?.count ? () => prisma.link.count() : undefined, 0),
    safeCall(prisma.dailyLinkStat?.aggregate ? () => prisma.dailyLinkStat.aggregate({ _sum: { clicks: true } }) : undefined, { _sum: { clicks: 0 } }),
    safeCall(prisma.dailyProfileStat?.aggregate ? () => prisma.dailyProfileStat.aggregate({ _sum: { views: true } }) : undefined, { _sum: { views: 0 } }),
    safeCall(prisma.userSubscription?.count ? () => prisma.userSubscription.count({ where: { status: "ACTIVE" } }) : undefined, 0),
    safeCall(prisma.financialInvoice?.aggregate ? () => prisma.financialInvoice.aggregate({ _sum: { amountTotal: true }, where: { status: "PAID", createdAt: { gte: thirtyDaysAgo } } }) : undefined, { _sum: { amountTotal: 0 } }),
    safeCall(prisma.financialInvoice?.aggregate ? () => prisma.financialInvoice.aggregate({ _sum: { amountTotal: true }, where: { status: "PAID", createdAt: { gte: sixtyDaysAgo, lt: thirtyDaysAgo } } }) : undefined, { _sum: { amountTotal: 0 } }),
    safeCall(prisma.dailyLinkStat?.findMany ? () => prisma.dailyLinkStat.findMany({ where: { date: { gte: sinceDate } } }) : undefined, []),
    safeCall(prisma.financialInvoice?.groupBy ? () => prisma.financialInvoice.groupBy({ by: ["createdAt"], where: { status: "PAID", createdAt: { gte: sinceDate } }, _sum: { amountTotal: true } }) : undefined, []),
    safeCall(prisma.user?.groupBy ? () => prisma.user.groupBy({ by: ["createdAt"], where: { createdAt: { gte: sinceDate } }, _count: { _all: true } }) : undefined, []),
    safeCall(prisma.user?.findMany ? () => prisma.user.findMany({ take: 5, orderBy: { createdAt: "desc" }, include: { profile: true, _count: { select: { links: true } } } }) : undefined, []),
    safeCall(prisma.financialInvoice?.findMany ? () => prisma.financialInvoice.findMany({ take: 10, orderBy: { createdAt: "desc" }, include: { user: { select: { username: true, email: true, profile: { select: { displayName: true } } } } } }) : undefined, []),
  ]);

  const clicksMap = sumByDay(recentClicks ?? [], (c) => c.date, (c) => Number(c.clicks ?? 0));
  const revenueMap = sumByDay(revenueRows ?? [], (r) => r.createdAt, (r) => Number(r._sum?.amountTotal ?? 0));
  const usersMap = sumByDay(userRows ?? [], (u) => u.createdAt, (u) => Number(u._count?._all ?? 0));

  const chartData = Array.from({ length: rangeDays }).map((_, i) => {
    const d = addDays(now, -(rangeDays - 1 - i));
    const iso = toIsoDay(d);
    return {
      date: d.toLocaleDateString("ar-SA", { month: "short", day: "numeric" }),
      revenue: revenueMap.get(iso) ?? 0,
      users: usersMap.get(iso) ?? 0,
      clicks: clicksMap.get(iso) ?? 0,
    };
  });

  const usernames = (creators ?? []).map((c) => c.username).filter(Boolean);
  const creatorIds = (creators ?? []).map((c) => c.id).filter(Boolean);
  const [creatorViewsRows, creatorRevRows] = await Promise.all([
    safeCall(usernames.length > 0 && prisma.dailyProfileStat?.groupBy ? () => prisma.dailyProfileStat.groupBy({ by: ["username"], where: { username: { in: usernames } }, _sum: { views: true } }) : undefined, []),
    safeCall(creatorIds.length > 0 && prisma.digitalOrder?.groupBy ? () => prisma.digitalOrder.groupBy({ by: ["creatorId"], where: { creatorId: { in: creatorIds }, status: "PAID" }, _sum: { amount: true } }) : undefined, []),
  ]);

  const creatorViewsMap = new Map((creatorViewsRows ?? []).map((r) => [r.username, Number(r._sum?.views ?? 0)]));
  const creatorRevMap = new Map((creatorRevRows ?? []).map((r) => [r.creatorId, Number(r._sum?.amount ?? 0)]));

  const topCreators: AdminCreatorLeaderboardItem[] = (creators ?? [])
    .map((c) => ({
      id: c.id,
      username: c.username,
      displayName: c.profile?.displayName ?? c.username,
      avatarUrl: c.profile?.avatarUrl ?? undefined,
      linksCount: c._count?.links ?? 0,
      viewsCount: creatorViewsMap.get(c.username) ?? 0,
      revenue: creatorRevMap.get(c.id) ?? 0,
    }))
    .sort((a, b) => b.viewsCount - a.viewsCount || b.revenue - a.revenue);

  const mrr = Number(currentMrrAgg?._sum?.amountTotal ?? 0);
  const prevMrr = Number(prevMrrAgg?._sum?.amountTotal ?? 0);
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
