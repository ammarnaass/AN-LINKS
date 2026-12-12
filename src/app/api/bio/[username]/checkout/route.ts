import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { executeBioStoreCheckout } from "@/features/products/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";

interface RouteParams {
  params: Promise<{ username: string }>;
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const limited = await enforceRateLimitAsync(request, "bio_checkout", {
      maxAttempts: 15,
      windowMs: 10 * 60 * 1000,
    });
    if (limited) return limited;

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const reqLocale = resolveApiLocale(
      request,
      typeof body?.locale === "string" ? body.locale : null
    );
    const { username } = await params;

    const result = await executeBioStoreCheckout({
      username,
      body: body && typeof body === "object" ? body : {},
      reqLocale,
      countryHeader: request.headers.get("cf-ipcountry") || request.headers.get("x-vercel-ip-country"),
      origin: request.nextUrl.origin || "",
      rawRefCode: request.cookies.get("anlinks_ref")?.value?.trim() || null,
    });

    if (!result.ok) {
      return NextResponse.json({ success: false, error: result.error }, { status: result.status });
    }

    const res = NextResponse.json(result.payload);
    if (result.claimSig) {
      res.cookies.set("anlinks_claim_sig", result.claimSig, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 3600,
      });
    }
    return res;
  } catch (error) {
    const t = getPublicApiCopy(resolveApiLocale(request));
    if (error instanceof Error && error.message === "STOCK_EXHAUSTED") {
      return NextResponse.json({ success: false, error: t.stockExhausted }, { status: 409 });
    }
    if (error instanceof Error && error.message === "COUPON_LIMIT_REACHED") {
      return NextResponse.json({ success: false, error: t.couponLimitReached }, { status: 400 });
    }
    if (error instanceof Error && error.message === "CURRENCY_MISMATCH") {
      return NextResponse.json({ success: false, error: t.currencyMismatch }, { status: 400 });
    }
    console.error("Digital checkout error:", error);
    return NextResponse.json({ success: false, error: t.checkoutFailed }, { status: 500 });
  }
}
