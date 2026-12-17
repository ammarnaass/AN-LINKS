import { prisma } from "@/shared/db";
import { getActiveCurrencyCatalog } from "@/shared/server/currency-catalog.server";
import type { CreatorOrderRowDTO, CreatorOrdersStatsDTO } from "../types/orders.types";
import {
  PAID_ORDER_STATUSES,
  PAID_ORDER_STATUS_SET,
  summarizePaidRevenueByCurrency,
} from "./revenue-aggregation.helper";

/** Fetch recent creator digital orders alongside live paid revenue statistics. */
export async function getCreatorOrdersAndStats(params: {
  creatorId: string;
  defaultProductTitle: string;
}): Promise<{ orders: CreatorOrderRowDTO[]; stats: CreatorOrdersStatsDTO }> {
  const { creatorId, defaultProductTitle } = params;
  const [rows, catalog] = await Promise.all([
    prisma.digitalOrder.findMany({
      where: { creatorId },
      include: { product: { select: { title: true, productType: true } } },
      orderBy: { createdAt: "desc" },
      take: 150,
    }),
    getActiveCurrencyCatalog().catch(() => null),
  ]);
  const fallbackCurrency = catalog?.baseCurrency || "USD";

  const orders: CreatorOrderRowDTO[] = rows.map((r) => {
    const net = typeof r.creatorNetAmount === "number" ? r.creatorNetAmount : r.amount;
    return {
      id: r.id,
      productId: r.productId,
      productTitle: r.product?.title || defaultProductTitle,
      productType: r.product?.productType || "DIGITAL",
      buyerEmail: r.buyerEmail,
      amount: r.amount,
      currency: (r.currency || fallbackCurrency).toUpperCase(),
      status: r.status,
      gatewayCode: r.gatewayCode,
      isSandbox: r.isSandbox,
      creatorNetAmount: net,
      isOrderBump: r.isOrderBump,
      affiliateCode: r.affiliateCode,
      createdAt: r.createdAt.toISOString(),
    };
  });

  let summary;
  let totalOrders = orders.length;
  let bumpOrdersCount = 0;

  if (typeof (prisma.digitalOrder as unknown as { groupBy?: unknown }).groupBy === "function") {
    const [groups, allCount, paidBumpCount] = await Promise.all([
      prisma.digitalOrder.groupBy({
        by: ["currency"],
        where: { creatorId, status: { in: [...PAID_ORDER_STATUSES] }, isSandbox: false },
        _sum: { amount: true, creatorNetAmount: true },
        _count: { _all: true },
      }),
      typeof prisma.digitalOrder.count === "function"
        ? prisma.digitalOrder.count({ where: { creatorId } })
        : Promise.resolve(orders.length),
      typeof prisma.digitalOrder.count === "function"
        ? prisma.digitalOrder.count({
            where: { creatorId, status: { in: [...PAID_ORDER_STATUSES] }, isSandbox: false, isOrderBump: true },
          })
        : Promise.resolve(
            orders.filter((o) => o.isOrderBump && PAID_ORDER_STATUS_SET.has(o.status) && !o.isSandbox).length
          ),
    ]);
    totalOrders = allCount;
    bumpOrdersCount = paidBumpCount;
    summary = summarizePaidRevenueByCurrency(
      groups.map((g) => ({
        currency: g.currency,
        gross: Number(g._sum?.amount ?? 0),
        net: Number(g._sum?.creatorNetAmount ?? g._sum?.amount ?? 0),
        count: g._count?._all ?? 0,
      })),
      fallbackCurrency
    );
  } else {
    const paidRows = orders.filter((o) => PAID_ORDER_STATUS_SET.has(o.status) && !o.isSandbox);
    bumpOrdersCount = paidRows.filter((o) => o.isOrderBump).length;
    summary = summarizePaidRevenueByCurrency(
      paidRows.map((o) => ({ currency: o.currency, gross: o.amount, net: o.creatorNetAmount, count: 1 })),
      fallbackCurrency
    );
  }

  const stats: CreatorOrdersStatsDTO = {
    totalOrders,
    paidLiveOrders: summary.totalPaidOrdersCount,
    grossRevenue: summary.primaryGrossRevenue,
    netRevenue: summary.primaryNetRevenue,
    averageOrderValue:
      summary.primaryPaidOrdersCount > 0
        ? Math.round((summary.primaryGrossRevenue / summary.primaryPaidOrdersCount) * 100) / 100
        : 0,
    bumpOrdersCount,
    primaryCurrency: summary.primaryCurrency,
    currencyTotals: summary.currencyTotals,
  };

  return { orders, stats };
}
