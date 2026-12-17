import { postJson } from "@/shared/lib/api-client";

export function validateSubscriptionCouponRequest(
  code: string,
  planSlug: string,
  amount: number,
  currency?: string
) {
  return postJson<{
    valid?: boolean;
    coupon?: { code?: string; discountType?: string; discountValue?: number };
    discountAmount?: number;
    error?: string;
  }>("/api/subscriptions/validate-coupon", { code, planSlug, amount, currency });
}

export function submitSubscriptionCheckoutRequest(payload: {
  planSlug: string;
  billingCycle: "YEARLY" | "MONTHLY";
  gatewayCode: string;
  currency: string;
  couponCode?: string;
}) {
  return postJson<{
    activated?: boolean;
    success?: boolean;
    redirectUrl?: string;
    checkoutUrl?: string;
    error?: string;
  }>("/api/subscriptions/checkout", payload);
}
