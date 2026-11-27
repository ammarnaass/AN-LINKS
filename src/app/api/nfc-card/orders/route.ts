import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { enforceRateLimitAsync } from "@/lib/rate-limiter";
import {
  getUserNfcOrders,
  createNfcCardOrder,
  CARRIER_OPTIONS,
} from "@/features/nfc-card/server/nfc-fulfillment.service";
import { CreateNfcOrderInput } from "@/features/nfc-card/types/nfc-orders.types";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
    }

    const orders = await getUserNfcOrders(session.user.id);
    return NextResponse.json({
      success: true,
      orders,
      carrierOptions: Object.values(CARRIER_OPTIONS),
    });
  } catch (error) {
    console.error("GET /api/nfc-card/orders error:", error);
    return NextResponse.json({ success: false, error: "فشل جلب طلبات البطاقات" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const rateLimit = await enforceRateLimitAsync(req, "nfc_order_create", { maxAttempts: 10, windowMs: 60 * 1000 });
  if (rateLimit) return rateLimit;

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
    }

    const body: CreateNfcOrderInput = await req.json();

    if (!body.recipientName?.trim()) {
      return NextResponse.json({ success: false, error: "اسم المستلم مطلوب" }, { status: 400 });
    }
    if (!body.phoneNumber?.trim()) {
      return NextResponse.json({ success: false, error: "رقم الجوال للتوصيل مطلوب" }, { status: 400 });
    }
    if (!body.city?.trim()) {
      return NextResponse.json({ success: false, error: "المدينة مطلوبة" }, { status: 400 });
    }
    if (!body.streetAddress?.trim()) {
      return NextResponse.json({ success: false, error: "العنوان الوطني أو اسم الشارع مطلوب" }, { status: 400 });
    }

    const order = await createNfcCardOrder(session.user.id, body);
    return NextResponse.json({ success: true, order }, { status: 201 });
  } catch (error) {
    console.error("POST /api/nfc-card/orders error:", error);
    return NextResponse.json({ success: false, error: "فشل إنشاء طلب البطاقة" }, { status: 500 });
  }
}
