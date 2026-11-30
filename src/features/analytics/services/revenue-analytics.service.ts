import { prisma } from "@/shared/db";
import {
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

const PAID_STATUSES = new Set(["PAID", "DELIVERED", "COMPLETED"]);

/** Computes live-order revenue funnel, conversion rate, period views growth, and UTM source attribution. */
export async function getCreatorRevenueFunnel(params: GetRevenueFunnelParams): Promise<CreatorRevenueFunnel> {
  const { creatorId, username, sinceDate, prevSinceDate, currentViews } = params;

  const orders = await prisma.digitalOrder.findMany({
    where: {
      creatorId,
      createdAt: { gte: sinceDate },
      status: { in: ["PAID", "DELIVERED", "COMPLETED"] },
      isSandbox: false,
    },
    select: {
      amount: true,
      creatorNetAmount: true,
      currency: true,
      utmSource: true,
      status: true,
      isSandbox: true,
    },
  });

  const livePaidOrders = orders.filter(
    (order) => !order.isSandbox && PAID_ORDER_STATUS_SET.has(order.status)
  );

  const currSummary = summarizePaidRevenueByCurrency(
    livePaidOrders.map((order) => ({
      currency: order.currency,
      gross: Number(order.amount) || 0,
      net: order.creatorNetAmount != null ? Number(order.creatorNetAmount) : Number(order.amount) || 0,
      count: 1,
    }))
  );

  const primaryCurrency = currSummary.primaryCurrency;
  const utmMap = new Map<string, { revenue: number; orders: number }>();

  for (const order of livePaidOrders) {
    const orderCurrency = (order.currency || "SAR").toUpperCase();
    const amount = orderCurrency === primaryCurrency ? Number(order.amount) || 0 : 0;
    const sourceKey = order.utmSource?.trim() || "مباشر";
    const existing = utmMap.get(sourceKey) ?? { revenue: 0, orders: 0 };
    existing.revenue += amount;
    existing.orders += 1;
    utmMap.set(sourceKey, existing);
  }

  let prevViewsTotal = params.prevViews;
  if (typeof prevViewsTotal !== "number") {
    const prevStats = await prisma.dailyProfileStat.findMany({
      where: {
        username,
        date: { gte: prevSinceDate, lt: sinceDate },
      },
      select: { views: true },
    });
    prevViewsTotal = prevStats.reduce((sum, s) => sum + (s.views || 0), 0);
  }

  const paidOrdersCount = livePaidOrders.length;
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
