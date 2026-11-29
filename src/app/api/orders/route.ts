import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { prisma } from "@/shared/db";
import { CreatorOrderRowDTO, CreatorOrdersStatsDTO, CurrencyRevenueBucket } from "@/features/orders/types/orders.types";

const PAID_STATUSES = new Set(["PAID", "DELIVERED", "COMPLETED"]);

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
  }

  const rows = await prisma.digitalOrder.findMany({
    where: { creatorId: session.user.id },
    include: { product: { select: { title: true, productType: true } } },
    orderBy: { createdAt: "desc" },
    take: 150,
  });

  let paidLiveOrders = 0;
  let grossRevenue = 0;
  let netRevenue = 0;
  let bumpOrdersCount = 0;
  const currencyMap = new Map<string, CurrencyRevenueBucket>();

  const orders: CreatorOrderRowDTO[] = rows.map((r) => {
    const net = typeof r.creatorNetAmount === "number" ? r.creatorNetAmount : r.amount;
    const curr = (r.currency || "SAR").toUpperCase();
    if (PAID_STATUSES.has(r.status) && !r.isSandbox) {
      paidLiveOrders++;
      grossRevenue = Math.round((grossRevenue + r.amount) * 100) / 100;
      netRevenue = Math.round((netRevenue + net) * 100) / 100;

      const bucket = currencyMap.get(curr) || { currency: curr, gross: 0, net: 0, count: 0 };
      bucket.gross = Math.round((bucket.gross + r.amount) * 100) / 100;
      bucket.net = Math.round((bucket.net + net) * 100) / 100;
      bucket.count++;
      currencyMap.set(curr, bucket);
    }
    if (r.isOrderBump) bumpOrdersCount++;
    return {
      id: r.id,
      productId: r.productId,
      productTitle: r.product?.title || "منتج رقمي",
      productType: r.product?.productType || "DIGITAL",
      buyerEmail: r.buyerEmail,
      amount: r.amount,
      currency: curr,
      status: r.status,
      gatewayCode: r.gatewayCode,
      isSandbox: r.isSandbox,
      creatorNetAmount: net,
      isOrderBump: r.isOrderBump,
      affiliateCode: r.affiliateCode,
      createdAt: r.createdAt.toISOString(),
    };
  });

  const currencyTotals = Array.from(currencyMap.values()).sort((a, b) => b.count - a.count);
  const primaryCurrency = currencyTotals[0]?.currency || "SAR";

  const stats: CreatorOrdersStatsDTO = {
    totalOrders: orders.length,
    paidLiveOrders,
    grossRevenue,
    netRevenue,
    averageOrderValue: paidLiveOrders > 0 ? Math.round((grossRevenue / paidLiveOrders) * 100) / 100 : 0,
    bumpOrdersCount,
    primaryCurrency,
    currencyTotals,
  };

  return NextResponse.json({ success: true, orders, stats });
}
