import { prisma } from "@/shared/db";
import {
  PAID_ORDER_STATUSES,
  PAID_ORDER_STATUS_SET,
  summarizePaidRevenueByCurrency,
  type CurrencyRevenueBucket,
} from "@/features/orders/server/revenue-aggregation.helper";

export interface UtmRevenueSource {
  source: string;
  revenue: number;
  orders: number;
}

export interface CreatorRevenueFunnel {
  grossRevenue: number;
  netRevenue: number;
  primaryCurrency?: string;
  currencyTotals?: CurrencyRevenueBucket[];
  paidOrdersCount: number;
  conversionRatePct: number;
  viewsGrowthPct: number;
  utmBreakdown: UtmRevenueSource[];
}

export interface GetRevenueFunnelParams {
  creatorId: string;
  username: string;
  sinceDate: Date;
  prevSinceDate: Date;
  currentViews: number;
  prevViews?: number;
}

interface RevenueSourceRow {
  currency?: string | null;
  utmSource?: string | null;
  gross: number;
  net: number;
  count: number;
}

/** Computes live-order revenue funnel, conversion rate, period views growth, and UTM source attribution. */
export async function getCreatorRevenueFunnel(params: GetRevenueFunnelParams): Promise<CreatorRevenueFunnel> {
  const { creatorId, username, sinceDate, prevSinceDate, currentViews } = params;

  const where = {
    creatorId,
    createdAt: { gte: sinceDate },
    status: { in: [...PAID_ORDER_STATUSES] },
    isSandbox: false,
  };

  let revenueRows: RevenueSourceRow[];
  const hasGroupBy = typeof (prisma.digitalOrder as unknown as { groupBy?: unknown })?.groupBy === "function";

  if (hasGroupBy) {
    const groups = await prisma.digitalOrder.groupBy({
      by: ["currency", "utmSource"],
      where,
      _sum: { amount: true, creatorNetAmount: true },
      _count: { _all: true },
    });
    revenueRows = groups.map((g) => {
      const gross = Number(g._sum?.amount ?? 0) || 0;
      const net = g._sum?.creatorNetAmount != null ? Number(g._sum.creatorNetAmount) || 0 : gross;
      return {
        currency: g.currency,
        utmSource: g.utmSource,
        gross,
        net,
        count: Number(g._count?._all ?? 0) || 0,
      };
    });
  } else {
    const orders = await prisma.digitalOrder.findMany({
      where,
      select: {
        amount: true,
        creatorNetAmount: true,
        currency: true,
        utmSource: true,
        status: true,
        isSandbox: true,
      },
    });
    revenueRows = orders
      .filter((order) => !order.isSandbox && PAID_ORDER_STATUS_SET.has(order.status))
      .map((order) => {
        const gross = Number(order.amount) || 0;
        const net = order.creatorNetAmount != null ? Number(order.creatorNetAmount) || 0 : gross;
        return {
          currency: order.currency,
          utmSource: order.utmSource,
          gross,
          net,
          count: 1,
        };
      });
  }

  const currSummary = summarizePaidRevenueByCurrency(revenueRows);
  const primaryCurrency = currSummary.primaryCurrency;
  const utmMap = new Map<string, { revenue: number; orders: number }>();

  for (const row of revenueRows) {
    const orderCurrency = (row.currency || "SAR").toUpperCase();
    if (orderCurrency !== primaryCurrency) continue;
    const sourceKey = row.utmSource?.trim() || "مباشر";
    const existing = utmMap.get(sourceKey) ?? { revenue: 0, orders: 0 };
    existing.revenue += row.gross;
    existing.orders += row.count;
    utmMap.set(sourceKey, existing);
  }

  let prevViewsTotal = params.prevViews;
  if (typeof prevViewsTotal !== "number") {
    const hasAggregate =
      typeof (prisma.dailyProfileStat as unknown as { aggregate?: unknown })?.aggregate === "function";
    if (hasAggregate) {
      const prevAgg = await prisma.dailyProfileStat.aggregate({
        where: { username, date: { gte: prevSinceDate, lt: sinceDate } },
        _sum: { views: true },
      });
      prevViewsTotal = Number(prevAgg._sum?.views ?? 0);
    } else {
      const prevStats = await prisma.dailyProfileStat.findMany({
        where: { username, date: { gte: prevSinceDate, lt: sinceDate } },
        select: { views: true },
      });
      prevViewsTotal = prevStats.reduce((sum, s) => sum + (s.views || 0), 0);
    }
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
      revenue: Math.round(data.revenue * 100) / 100,
      orders: data.orders,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  return {
    grossRevenue: currSummary.primaryGrossRevenue,
    netRevenue: currSummary.primaryNetRevenue,
    primaryCurrency,
    currencyTotals: currSummary.currencyTotals,
    paidOrdersCount,
    conversionRatePct,
    viewsGrowthPct,
    utmBreakdown,
  };
}
