import { prisma } from "@/shared/db";
import {
  PAID_ORDER_STATUSES,
  PAID_ORDER_STATUS_SET,
} from "@/shared/lib/revenue-aggregation";
import type { CreatorRevenueFunnel, UtmRevenueSource } from "../types/analytics.types";
import {
  buildRevenueFunnelSummary,
  type RevenueSourceRow,
} from "./revenue-funnel-math.helper";

export type { CreatorRevenueFunnel, UtmRevenueSource };

export interface GetRevenueFunnelParams {
  creatorId: string;
  username: string;
  sinceDate: Date;
  prevSinceDate: Date;
  currentViews: number;
  prevViews?: number;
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

  const [currencyRows, bookingRecords] = await Promise.all([
    typeof prisma.currencyConfig?.findMany === "function"
      ? Promise.resolve(
          prisma.currencyConfig.findMany({
            where: { isActive: true },
            select: { code: true, exchangeRateToUSD: true },
          })
        ).catch(() => [])
      : Promise.resolve([]),
    typeof prisma.appointmentBooking?.findMany === "function"
      ? Promise.resolve(
          prisma.appointmentBooking.findMany({
            where: {
              creatorId,
              createdAt: { gte: sinceDate },
              status: { in: ["CONFIRMED", "COMPLETED"] },
              isSandbox: false,
            },
            select: {
              amountPaid: true,
              creatorNetAmount: true,
              service: { select: { currency: true } },
            },
          })
        ).catch(() => [])
      : Promise.resolve([]),
  ]);

  const bookingRevenueRows: RevenueSourceRow[] = (Array.isArray(bookingRecords) ? bookingRecords : []).map(
    (booking) => {
      const gross = Number(booking.amountPaid ?? 0) || 0;
      const net =
        booking.creatorNetAmount != null ? Number(booking.creatorNetAmount) || 0 : gross;
      return {
        currency: booking.service?.currency || "SAR",
        utmSource: null,
        gross,
        net,
        count: 1,
      };
    }
  );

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

  return buildRevenueFunnelSummary({
    allRevenueRows: [...revenueRows, ...bookingRevenueRows],
    currencyRows: Array.isArray(currencyRows) ? currencyRows : [],
    currentViews,
    prevViewsTotal,
  });
}
