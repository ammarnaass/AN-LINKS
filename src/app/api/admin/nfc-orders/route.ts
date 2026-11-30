import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/features/admin/server/admin.guard";
import { listAdminNfcOrders } from "@/features/nfc-card/server/nfc-fulfillment.service";

export async function GET(req: NextRequest) {
  const guard = await requireAdminSession();
  if (!guard.authorized) return guard.response;

  try {
    const status = req.nextUrl.searchParams.get("status") || undefined;
    const orders = await listAdminNfcOrders(status);
    return NextResponse.json({ success: true, orders });
  } catch (error) {
    console.error("GET /api/admin/nfc-orders error:", error);
    return NextResponse.json({ success: false, error: "تعذر جلب طلبات بطاقات NFC" }, { status: 500 });
  }
}
