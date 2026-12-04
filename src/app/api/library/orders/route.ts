import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import {
  getBuyerPurchasedOrders,
  verifyBuyerLibraryToken,
} from "@/features/orders/server/buyer-library.service";

export async function GET(request: NextRequest) {
  const limited = await enforceRateLimitAsync(request, "library_orders_get", {
    maxAttempts: 30,
    windowMs: 5 * 60 * 1000,
  });
  if (limited) return limited;

  try {
    const token = request.nextUrl.searchParams.get("token")?.trim();
    const check = verifyBuyerLibraryToken(token);

    if (!check.valid || !check.email) {
      return NextResponse.json(
        { success: false, error: "رابط الجلسة غير صالح أو منتهي الصلاحية" },
        { status: 401 }
      );
    }

    const orders = await getBuyerPurchasedOrders(check.email, token);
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
