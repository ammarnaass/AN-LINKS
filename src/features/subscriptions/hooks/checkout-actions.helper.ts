import { getCheckoutCopy } from "../utils/checkout-copy";
import type { AppliedCoupon } from "../utils/pricing-calculator";
import {
  submitSubscriptionCheckoutRequest,
  validateSubscriptionCouponRequest,
} from "../services/subscriptions.client";

/** Call backend coupon validator and return parsed coupon payload or localized error message. */
export async function validateSubscriptionCouponAction(params: {
  cleanCode: string;
  planSlug: string;
  subtotal: number;
  currencyCode?: string;
  currencySymbol: string;
  locale: string;
}): Promise<{ coupon: AppliedCoupon | null; statusMsg: string }> {
  const { cleanCode, planSlug, subtotal, currencyCode, currencySymbol, locale } = params;
  const copy = getCheckoutCopy(locale);
  const { ok, data: json } = await validateSubscriptionCouponRequest(cleanCode, planSlug, subtotal, currencyCode);
  if (!ok || !json.valid || !json.coupon) {
    return { coupon: null, statusMsg: json.error || copy.invalidCoupon };
  }
  const serverDiscount = Number(json.discountAmount);
  const couponType = String(json.coupon.discountType || "PERCENTAGE");
  const effectiveValue =
    couponType !== "PERCENTAGE" && Number.isFinite(serverDiscount) && serverDiscount > 0
      ? serverDiscount
      : Number(json.coupon.discountValue || 0);
  const coupon: AppliedCoupon = {
    code: String(json.coupon.code || cleanCode),
    discountType: couponType,
    discountValue: effectiveValue,
  };
  const label = coupon.discountType === "PERCENTAGE" ? `${coupon.discountValue}%` : `${coupon.discountValue} ${currencySymbol}`;
  return { coupon, statusMsg: copy.couponApplied(label) };
}

/** Submit subscription checkout session request and resolve redirect/activation status. */
export async function submitSubscriptionCheckoutAction(params: {
  planSlug: string;
  isYearly: boolean;
  gatewayCode: string;
  currency: string;
  couponCode?: string;
  locale: string;
}): Promise<{ redirectUrl?: string; activated: boolean }> {
  const { planSlug, isYearly, gatewayCode, currency, couponCode, locale } = params;
  const copy = getCheckoutCopy(locale);
  const { ok, data } = await submitSubscriptionCheckoutRequest({
    planSlug,
    billingCycle: isYearly ? "YEARLY" : "MONTHLY",
    gatewayCode,
    currency,
    couponCode,
  });
  if (!ok) throw new Error(data.error || copy.checkoutFailed);
  const nextUrl = data.redirectUrl || data.checkoutUrl;
  if (!data.activated && nextUrl) return { redirectUrl: nextUrl, activated: false };
  return { activated: Boolean(data.activated || data.success) };
}
