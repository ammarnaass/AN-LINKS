import { getActiveCurrencyCatalog } from "@/shared/server/currency-catalog.server";
import { convertMoney, roundMoney } from "@/shared/lib/money";
import type { getStudioApiCopy } from "@/shared/i18n/utils/studio-api-i18n";
import { checkCouponEligibility } from "./subscription-coupon.helper";
import { findPromotionCouponByCode } from "./public-plans.service";

type StudioApiCopy = ReturnType<typeof getStudioApiCopy>;
type PromotionCouponRecord = NonNullable<Awaited<ReturnType<typeof findPromotionCouponByCode>>>;

export interface ValidateCouponBody {
  code?: string;
  planSlug?: string;
  amount?: number;
  currency?: string;
}

export interface CouponValidationOutcome {
  status: number;
  payload: unknown;
}

async function resolveCouponPricing(coupon: PromotionCouponRecord, body: ValidateCouponBody) {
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
  return { discountAmount, finalAmount };
}

/** Validates a promotion coupon, eligibility, and computes discount amounts for checkout. */
export async function validateCouponForCheckout(params: {
  body: ValidateCouponBody;
  userId: string | null;
  t: StudioApiCopy;
}): Promise<CouponValidationOutcome> {
  const { body, userId, t } = params;
  const rawCode = body?.code;
  if (!rawCode || typeof rawCode !== "string" || !rawCode.trim()) {
    return { status: 400, payload: { success: false, valid: false, error: t.couponCodeReq } };
  }

  const code = rawCode.trim().toUpperCase();
  const coupon = await findPromotionCouponByCode(code);
  // Support both schema property (applicablePlanSlugs) and potential alias (allowedPlans)
  const couponWithAlias = coupon as (typeof coupon & { allowedPlans?: string[] }) | null;
  const applicablePlanSlugs = couponWithAlias?.applicablePlanSlugs || couponWithAlias?.allowedPlans;

  const eligibility = await checkCouponEligibility({
    coupon: coupon ? { ...coupon, applicablePlanSlugs } : null,
    userId,
    planSlug: body.planSlug || null,
    now: new Date(),
  });

  if (!eligibility.valid || !coupon) {
    return {
      status: 400,
      payload: {
        success: false,
        valid: false,
        error: eligibility.valid ? t.couponInvalid : eligibility.error,
      },
    };
  }

  const { discountAmount, finalAmount } = await resolveCouponPricing(coupon, body);
  return {
    status: 200,
    payload: {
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
    },
  };
}
