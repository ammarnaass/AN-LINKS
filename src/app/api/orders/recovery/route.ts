import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { prisma } from "@/shared/db";
import {
  listRecoverablePendingOrders,
  processAbandonedCheckoutsRecovery,
} from "@/features/products/server/checkout-recovery.service";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
  }

  const pending = await listRecoverablePendingOrders(session.user.id);
  return NextResponse.json({
    success: true,
    recoverableCount: pending.length,
    orders: pending.map((o) => ({
      id: o.id,
      buyerEmail: o.buyerEmail,
      amount: o.amount,
      currency: o.currency,
      productTitle: o.product?.title || "منتج رقمي",
      createdAt: o.createdAt,
    })),
  });
}

export async function POST() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      username: true,
      profile: { select: { whatsappAlertsEnabled: true } },
    },
  });

  if (!user) {
    return NextResponse.json({ success: false, error: "المستخدم غير موجود" }, { status: 404 });
  }

  const result = await processAbandonedCheckoutsRecovery({
    creatorId: session.user.id,
    creatorUsername: user.username,
    whatsappEnabled: Boolean(user.profile?.whatsappAlertsEnabled),
  });

  return NextResponse.json({ success: true, ...result });
}
