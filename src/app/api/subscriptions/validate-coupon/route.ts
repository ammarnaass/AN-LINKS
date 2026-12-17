import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { checkCouponEligibility, findPromotionCouponByCode } from "@/features/subscriptions/server";
import { getActiveCurrencyCatalog } from "@/shared/server/currency-catalog.server";
import { convertMoney, roundMoney } from "@/shared/lib/money";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getStudioApiCopy } from "@/shared/i18n/utils/studio-api-i18n";

interface ValidateCouponBody {
  code?: string;
  planSlug?: string;
  amount?: number;
  currency?: string;
}

export async function POST(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;
  const t = getStudioApiCopy(resolveApiLocale(request));

  const limited = await enforceRateLimitAsync(request, "validate_coupon", {
    maxAttempts: 15,
    windowMs: 60 * 1000,
  });
  if (limited) return limited;

  try {
    let body: ValidateCouponBody;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, valid: false, error: t.couponBodyInvalid },
        { status: 400 }
      );
    }

    const rawCode = body?.code;
    if (!rawCode || typeof rawCode !== "string" || !rawCode.trim()) {
      return NextResponse.json(
        { success: false, valid: false, error: t.couponCodeReq },
        { status: 400 }
      );
    }

    const code = rawCode.trim().toUpperCase();
    const coupon = await findPromotionCouponByCode(code);
    const session = await Promise.resolve(getServerSession(authOptions)).catch(() => null);
    // Support both schema property (applicablePlanSlugs) and potential alias (allowedPlans)
    const couponWithAlias = coupon as (typeof coupon & { allowedPlans?: string[] }) | null;
    const applicablePlanSlugs = couponWithAlias?.applicablePlanSlugs || couponWithAlias?.allowedPlans;

    const eligibility = await checkCouponEligibility({
      coupon: coupon ? { ...coupon, applicablePlanSlugs } : null,
      userId: session?.user?.id || null,
      planSlug: body.planSlug || null,
      now: new Date(),
    });

    if (!eligibility.valid || !coupon) {
      return NextResponse.json(
        {
          success: false,
          valid: false,
          error: eligibility.valid ? t.couponInvalid : eligibility.error,
        },
        { status: 400 }
      );
    }

    let discountAmount = 0;
    let finalAmount = 0;
    const needCatalog = !body.currency || coupon.discountType !== "PERCENTAGE";
    const catalog = needCatalog ? await getActiveCurrencyCatalog() : null;
    const fallbackCurr = catalog?.baseCurrency || "USD";
    const targetCurrency = (body.currency || fallbackCurr).trim().toUpperCase();

    if (typeof body.amount === "number" && !isNaN(body.amount)) {
      const baseAmount = Math.max(0, body.amount);
      if (coupon.discountType === "PERCENTAGE") {
        discountAmount = roundMoney((baseAmount * coupon.discountValue) / 100, targetCurrency);
      } else {
        const couponCurr = ((coupon as { currency?: string | null }).currency || fallbackCurr).toUpperCase();
        const convertedVal =
          couponCurr !== targetCurrency
            ? convertMoney({
                amount: coupon.discountValue,
                fromCurrency: couponCurr,
                toCurrency: targetCurrency,
                specs: catalog?.rateMap,
              })
            : coupon.discountValue;
        discountAmount = roundMoney(Math.min(convertedVal, baseAmount), targetCurrency);
      }
      finalAmount = Math.max(0, roundMoney(baseAmount - discountAmount, targetCurrency));
    }

    return NextResponse.json({
      success: true,
      valid: true,
      coupon: {
        code: coupon.code,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        currency: (coupon as { currency?: string | null }).currency ?? null,
      },
      discountAmount,
      finalAmount,
    });
  } catch (error) {
    console.error("Error validating coupon:", error);
    return NextResponse.json(
      {
        success: false,
        valid: false,
        error: t.couponVerifyErr,
      },
      { status: 500 }
    );
  }
}
