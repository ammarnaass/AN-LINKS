import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { prisma } from "@/shared/db";
import { CreatorOrderRowDTO, CreatorOrdersStatsDTO } from "@/features/orders/types/orders.types";
import {
  PAID_ORDER_STATUSES,
  PAID_ORDER_STATUS_SET,
  summarizePaidRevenueByCurrency,
} from "@/features/orders/server/revenue-aggregation.helper";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getCommerceExtraApiCopy } from "@/shared/i18n/utils/commerce-extra-api-i18n";

export async function GET(request: NextRequest) {
  const locale = resolveApiLocale(request);
  const t = getCommerceExtraApiCopy(locale);
  const defaultProductTitle =
    locale === "en" ? "Digital Product" : locale === "fr" ? "Produit numérique" : "منتج رقمي";
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const rows = await prisma.digitalOrder.findMany({
      where: { creatorId: session.user.id },
      include: { product: { select: { title: true, productType: true } } },
      orderBy: { createdAt: "desc" },
      take: 150,
    });

    const orders: CreatorOrderRowDTO[] = rows.map((r) => {
      const net = typeof r.creatorNetAmount === "number" ? r.creatorNetAmount : r.amount;
      return {
        id: r.id,
        productId: r.productId,
        productTitle: r.product?.title || defaultProductTitle,
        productType: r.product?.productType || "DIGITAL",
        buyerEmail: r.buyerEmail,
        amount: r.amount,
        currency: (r.currency || "SAR").toUpperCase(),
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
          where: { creatorId: session.user.id, status: { in: [...PAID_ORDER_STATUSES] }, isSandbox: false },
          _sum: { amount: true, creatorNetAmount: true },
          _count: { _all: true },
        }),
        typeof prisma.digitalOrder.count === "function"
          ? prisma.digitalOrder.count({ where: { creatorId: session.user.id } })
          : Promise.resolve(orders.length),
        typeof prisma.digitalOrder.count === "function"
          ? prisma.digitalOrder.count({
              where: {
                creatorId: session.user.id,
                status: { in: [...PAID_ORDER_STATUSES] },
                isSandbox: false,
                isOrderBump: true,
              },
            })
          : Promise.resolve(orders.filter((o) => o.isOrderBump && PAID_ORDER_STATUS_SET.has(o.status) && !o.isSandbox).length),
      ]);
      totalOrders = allCount;
      bumpOrdersCount = paidBumpCount;
      summary = summarizePaidRevenueByCurrency(
        groups.map((g) => ({
          currency: g.currency,
          gross: Number(g._sum?.amount ?? 0),
          net: Number(g._sum?.creatorNetAmount ?? g._sum?.amount ?? 0),
          count: g._count?._all ?? 0,
        }))
      );
    } else {
      const paidRows = orders.filter((o) => PAID_ORDER_STATUS_SET.has(o.status) && !o.isSandbox);
      bumpOrdersCount = paidRows.filter((o) => o.isOrderBump).length;
      summary = summarizePaidRevenueByCurrency(
        paidRows.map((o) => ({ currency: o.currency, gross: o.amount, net: o.creatorNetAmount, count: 1 }))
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

    return NextResponse.json({ success: true, orders, stats });
  } catch (err) {
    console.error("GET /api/orders error:", err);
    return NextResponse.json({ success: false, error: t.ordersFetchErr }, { status: 500 });
  }
}
