import { CurrencySpecInput } from "@/shared/lib/money";
import { validateCreatorCoupon } from "./creator-coupon.service";
import { resolveEffectiveProductPrice } from "@/features/scarcity";
import { resolveRegionalPppDiscount } from "@/features/scarcity/server";

export interface CheckoutUnitPricingResult {
  ok: boolean;
  error?: string;
  finalUnitAmount: number;
  discountAmount: number;
  appliedCouponCode: string | null;
}

/**
 * Resolves effective product price with PPP regional parity and optional creator coupon.
 * Never stacks PPP and coupon discounts; applies whichever gives the buyer the better single discount.
 */
export async function resolveCheckoutUnitPricing(params: {
  creatorId: string;
  product: {
    id: string;
    price: number;
    isScarcityActive?: boolean | null;
    flashSalePrice?: number | null;
    flashSaleEndsAt?: Date | null;
    pppEnabled?: boolean | null;
    currency?: string | null;
  };
  countryHeader?: string | null;
  couponCodeInput?: string;
  specs?: CurrencySpecInput;
}): Promise<CheckoutUnitPricingResult> {
  const effectivePrice = resolveEffectiveProductPrice(params.product);
  const ppp = resolveRegionalPppDiscount(
    params.countryHeader,
    effectivePrice,
    params.product.pppEnabled
  );

  let finalUnitAmount = ppp.finalAmount;
  let discountAmount = ppp.discountAmount;
  let appliedCouponCode: string | null = null;

  const cleanCoupon = (params.couponCodeInput || "").trim();
  if (cleanCoupon) {
    const cpn = await validateCreatorCoupon({
      creatorId: params.creatorId,
      productId: params.product.id,
      code: cleanCoupon,
      originalAmount: effectivePrice,
      targetCurrency: params.product.currency || "SAR",
      specs: params.specs,
    });
    if (!cpn.valid) {
      return {
        ok: false,
        error: cpn.error || "كود الخصم غير صالح",
        finalUnitAmount: effectivePrice,
        discountAmount: 0,
        appliedCouponCode: null,
      };
    }
    if (cpn.finalAmount <= ppp.finalAmount) {
      finalUnitAmount = cpn.finalAmount;
      discountAmount = cpn.discountAmount;
      appliedCouponCode = cpn.code || null;
    }
  }

  return {
    ok: true,
    finalUnitAmount,
    discountAmount,
    appliedCouponCode,
  };
}
