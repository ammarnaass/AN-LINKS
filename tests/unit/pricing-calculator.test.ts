import { describe, it, expect } from "vitest";
import {
  resolvePlanPriceAmount,
  computeSubscriptionPricingBreakdown,
  DEFAULT_CHECKOUT_CURRENCIES,
  SUBSCRIPTION_VAT_RATE,
  PlanPriceEntry,
} from "@/features/subscriptions/utils/pricing-calculator";
import { PRICING_PLANS } from "@/features/landing/constants/pricing-plans";
import { pricingTiersAr, pricingTiersEn } from "@/features/landing/constants/i18n/landing-pricing-tiers";

const MOCK_PRO_PRICES: PlanPriceEntry[] = [
  { currency: "SAR", billingCycle: "MONTHLY", amount: 49, isActive: true },
  { currency: "SAR", billingCycle: "YEARLY", amount: 490, isActive: true },
  { currency: "USD", billingCycle: "MONTHLY", amount: 14, isActive: true },
  { currency: "USD", billingCycle: "YEARLY", amount: 140, isActive: true },
  { currency: "AED", billingCycle: "MONTHLY", amount: 49, isActive: true },
  { currency: "EGP", billingCycle: "MONTHLY", amount: 690, isActive: true },
];

describe("Unified Subscription Pricing Calculator & Tier Parity", () => {
  it("parses PlanPrice[] entries from /api/subscriptions/plans by currency and billingCycle", () => {
    expect(
      resolvePlanPriceAmount({
        planSlug: "pro",
        prices: MOCK_PRO_PRICES,
        cycle: "MONTHLY",
        targetCurrency: "SAR",
        currencies: DEFAULT_CHECKOUT_CURRENCIES,
      })
    ).toBe(49);

    expect(
      resolvePlanPriceAmount({
        planSlug: "pro",
        prices: MOCK_PRO_PRICES,
        cycle: "YEARLY",
        targetCurrency: "SAR",
        currencies: DEFAULT_CHECKOUT_CURRENCIES,
      })
    ).toBe(490);

    expect(
      resolvePlanPriceAmount({
        planSlug: "pro",
        prices: MOCK_PRO_PRICES,
        cycle: "YEARLY",
        targetCurrency: "USD",
        currencies: DEFAULT_CHECKOUT_CURRENCIES,
      })
    ).toBe(140);
  });

  it("converts via USD exchange rate when target currency is not directly seeded in PlanPrice[]", () => {
    const eurRate = DEFAULT_CHECKOUT_CURRENCIES.find((c) => c.code === "EUR")!.rate;
    const expected = Math.round(14 * eurRate * 100) / 100;
    expect(
      resolvePlanPriceAmount({
        planSlug: "pro",
        prices: MOCK_PRO_PRICES,
        cycle: "MONTHLY",
        targetCurrency: "EUR",
        currencies: DEFAULT_CHECKOUT_CURRENCIES,
      })
    ).toBe(expected);
  });

  it("computes subtotal, percentage/fixed coupon discount, 15% VAT, and totalWithVat", () => {
    const noCoupon = computeSubscriptionPricingBreakdown({ subtotal: 49 });
    expect(noCoupon.vatRate).toBe(SUBSCRIPTION_VAT_RATE);
    expect(noCoupon.vatRate).toBe(0.15);
    expect(noCoupon.discountAmount).toBe(0);
    expect(noCoupon.vatAmount).toBe(7.35);
    expect(noCoupon.totalWithVat).toBe(56.35);

    const pctCoupon = computeSubscriptionPricingBreakdown({
      subtotal: 490,
      coupon: { code: "LAUNCH50", discountType: "PERCENTAGE", discountValue: 50 },
    });
    expect(pctCoupon.discountAmount).toBe(245);
    expect(pctCoupon.discountedSubtotal).toBe(245);
    expect(pctCoupon.vatAmount).toBe(36.75);
    expect(pctCoupon.totalWithVat).toBe(281.75);

    const fixedCoupon = computeSubscriptionPricingBreakdown({
      subtotal: 49,
      coupon: { code: "FLAT10", discountType: "FIXED_AMOUNT", discountValue: 10 },
    });
    expect(fixedCoupon.discountAmount).toBe(10);
    expect(fixedCoupon.discountedSubtotal).toBe(39);
    expect(fixedCoupon.vatAmount).toBe(5.85);
    expect(fixedCoupon.totalWithVat).toBe(44.85);
  });

  it("keeps PRICING_PLANS aligned with seeded SAR/USD prices and landing tiers", () => {
    const pro = PRICING_PLANS.find((p) => p.id === "pro")!;
    const agency = PRICING_PLANS.find((p) => p.id === "agency")!;
    const arPro = pricingTiersAr.find((t) => t.id === "pro")!;
    const enPro = pricingTiersEn.find((t) => t.id === "pro")!;

    expect(pro.priceMonthly).toBe(enPro.priceMonthly);
    expect(pro.priceYearly).toBe(enPro.priceYearlyMonthlyEquiv);
    expect(
      resolvePlanPriceAmount({
        planSlug: "pro",
        prices: pro.prices,
        cycle: "MONTHLY",
        targetCurrency: "SAR",
        currencies: DEFAULT_CHECKOUT_CURRENCIES,
      })
    ).toBe(arPro.priceMonthly);
    expect(
      resolvePlanPriceAmount({
        planSlug: "agency",
        prices: agency.prices,
        cycle: "YEARLY",
        targetCurrency: "SAR",
        currencies: DEFAULT_CHECKOUT_CURRENCIES,
      })
    ).toBe(1490);
  });
});
