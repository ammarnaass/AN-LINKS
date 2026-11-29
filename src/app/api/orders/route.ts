import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { prisma } from "@/shared/db";
import { CreatorOrderRowDTO, CreatorOrdersStatsDTO } from "@/features/orders/types/orders.types";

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

  const orders: CreatorOrderRowDTO[] = rows.map((r) => {
    const net = typeof r.creatorNetAmount === "number" ? r.creatorNetAmount : r.amount;
    if (r.status === "PAID" && !r.isSandbox) {
      paidLiveOrders++;
      grossRevenue = Math.round((grossRevenue + r.amount) * 100) / 100;
      netRevenue = Math.round((netRevenue + net) * 100) / 100;
    }
    if (r.isOrderBump) bumpOrdersCount++;
    return {
      id: r.id,
      productId: r.productId,
      productTitle: r.product?.title || "منتج رقمي",
      productType: r.product?.productType || "DIGITAL",
      buyerEmail: r.buyerEmail,
      amount: r.amount,
      currency: r.currency,
      status: r.status,
      gatewayCode: r.gatewayCode,
      isSandbox: r.isSandbox,
      creatorNetAmount: net,
      isOrderBump: r.isOrderBump,
      affiliateCode: r.affiliateCode,
      createdAt: r.createdAt.toISOString(),
    };
  });

  const stats: CreatorOrdersStatsDTO = {
    totalOrders: orders.length,
    paidLiveOrders,
    grossRevenue,
    netRevenue,
    averageOrderValue: paidLiveOrders > 0 ? Math.round((grossRevenue / paidLiveOrders) * 100) / 100 : 0,
    bumpOrdersCount,
  };

  return NextResponse.json({ success: true, orders, stats });
}
