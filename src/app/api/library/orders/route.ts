import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import {
  getBuyerPurchasedOrders,
  verifyBuyerLibraryToken,
} from "@/features/orders/server/buyer-library.service";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";

export async function GET(request: NextRequest) {
  const limited = await enforceRateLimitAsync(request, "library_orders_get", {
    maxAttempts: 30,
    windowMs: 5 * 60 * 1000,
  });
  if (limited) return limited;

  const t = getPublicApiCopy(resolveApiLocale(request));
  try {
    const token = request.nextUrl.searchParams.get("token")?.trim();
    const check = verifyBuyerLibraryToken(token);

    if (!check.valid || !check.email) {
      return NextResponse.json(
        { success: false, error: t.sessionInvalid },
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
    return NextResponse.json({ success: false, error: t.libraryFetchErr }, { status: 500 });
  }
}
