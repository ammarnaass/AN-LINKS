import { NextRequest, NextResponse } from "next/server";
import {
  getBuyerPurchasedOrders,
  verifyBuyerLibraryToken,
} from "@/features/orders/server/buyer-library.service";

export async function GET(request: NextRequest) {
  try {
    const token = request.nextUrl.searchParams.get("token")?.trim();
    const check = verifyBuyerLibraryToken(token);

    if (!check.valid || !check.email) {
      return NextResponse.json(
        { success: false, error: "رابط الجلسة غير صالح أو منتهي الصلاحية" },
        { status: 401 }
      );
    }

    const orders = await getBuyerPurchasedOrders(check.email);
    return NextResponse.json({
      success: true,
      email: check.email,
      orders,
    });
  } catch (error) {
    console.error("Buyer library orders fetch error:", error);
    return NextResponse.json({ success: false, error: "تعذر جلب سجل المشتريات" }, { status: 500 });
  }
}
