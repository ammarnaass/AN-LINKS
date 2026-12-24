import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import {
  resolvePlanPriceAmount,
  computeSubscriptionPricingBreakdown,
  fetchLiveCheckoutCatalog,
  DEFAULT_CHECKOUT_CURRENCIES,
  SUBSCRIPTION_VAT_RATE,
  PlanPriceEntry,
} from "@/features/subscriptions/utils/pricing-calculator";
import { resolveSubscriptionSubtotal } from "@/features/subscriptions/server/subscription-checkout.helper";
import { computeVatBreakdown } from "@/features/payments/server/zatca-tlv.service";
import { PRICING_PLANS } from "@/features/landing/constants/pricing-plans";
import { pricingTiersAr, pricingTiersEn } from "@/features/landing/constants/i18n/landing-pricing-tiers";
import { prisma } from "@/shared/db";
import * as plansRoute from "@/app/api/subscriptions/plans/route";

vi.mock("@/shared/db", () => ({
  prisma: {
    currencyConfig: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
    },
    subscriptionPlan: {
      findMany: vi.fn(),
    },
  },
}));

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

  it("keeps PRICING_PLANS aligned with seeded USD prices and landing tiers", () => {
    const pro = PRICING_PLANS.find((p) => p.id === "pro")!;
    const business = PRICING_PLANS.find((p) => p.id === "business")!;
    const arPro = pricingTiersAr.find((t) => t.id === "pro")!;
    const enPro = pricingTiersEn.find((t) => t.id === "pro")!;

    expect(pro.priceMonthly).toBe(enPro.priceMonthly);
    expect(pro.priceYearly).toBe(enPro.priceYearlyMonthlyEquiv);
    expect(arPro.priceMonthly).toBe(14);
    expect(
      resolvePlanPriceAmount({
        planSlug: "pro",
        prices: pro.prices,
        cycle: "MONTHLY",
        targetCurrency: "USD",
        currencies: DEFAULT_CHECKOUT_CURRENCIES,
      })
    ).toBe(14);
    expect(
      resolvePlanPriceAmount({
        planSlug: "business",
        prices: business.prices,
        cycle: "YEARLY",
        targetCurrency: "USD",
        currencies: DEFAULT_CHECKOUT_CURRENCIES,
      })
    ).toBe(390);
  });

  describe("Client/Server VAT & Unseeded Currency Parity", () => {
    beforeEach(() => {
      vi.clearAllMocks();
    });

    afterEach(() => {
      vi.unstubAllEnvs();
      vi.unstubAllGlobals();
    });

    it("returns vatRate=0 when ZATCA_VAT_NUMBER is unset and vatRate=0.15 when set, matching computeVatBreakdown", async () => {
      vi.mocked(prisma.currencyConfig.findMany).mockResolvedValue([
        { code: "SAR", symbol: "ر.س", exchangeRateToUSD: 3.7508, isBaseCurrency: true, autoDetectCountries: ["SA"] },
      ] as any);
      vi.mocked(prisma.subscriptionPlan.findMany).mockResolvedValue([] as any);

      vi.stubEnv("ZATCA_VAT_NUMBER", "");
      const resNoVat = await plansRoute.GET(new NextRequest("http://localhost:3000/api/subscriptions/plans"));
      const jsonNoVat = await resNoVat.json();
      expect(jsonNoVat.vatRate).toBe(0);
      const serverNoVat = computeVatBreakdown({ netSubtotal: 49, currency: "SAR" });
      const clientNoVat = computeSubscriptionPricingBreakdown({ subtotal: 49, vatRate: jsonNoVat.vatRate });
      expect(clientNoVat.vatRate).toBe(serverNoVat.vatRate);
      expect(clientNoVat.vatAmount).toBe(serverNoVat.taxAmount);
      expect(clientNoVat.totalWithVat).toBe(serverNoVat.amountTotal);

      vi.stubEnv("ZATCA_VAT_NUMBER", "300000000000003");
      const resWithVat = await plansRoute.GET(new NextRequest("http://localhost:3000/api/subscriptions/plans"));
      const jsonWithVat = await resWithVat.json();
      expect(jsonWithVat.vatRate).toBe(0.15);
      const serverWithVat = computeVatBreakdown({ netSubtotal: 49, currency: "SAR" });
      const clientWithVat = computeSubscriptionPricingBreakdown({ subtotal: 49, vatRate: jsonWithVat.vatRate });
      expect(clientWithVat.vatRate).toBe(serverWithVat.vatRate);
      expect(clientWithVat.vatAmount).toBe(serverWithVat.taxAmount);
      expect(clientWithVat.totalWithVat).toBe(serverWithVat.amountTotal);
    });

    it("captures server vatRate in fetchLiveCheckoutCatalog", async () => {
      const fetchMock = vi.fn(async (url: string) => {
        if (url === "/api/subscriptions/plans") {
          return { ok: true, json: async () => ({ success: true, plans: [], vatRate: 0 }) } as Response;
        }
        return { ok: true, json: async () => ({ success: true, currencies: [] }) } as Response;
      });
      vi.stubGlobal("fetch", fetchMock);
      const catalog = await fetchLiveCheckoutCatalog();
      expect(catalog.vatRate).toBe(0);
    });

    it("matches EUR and KWD unseeded currency conversion between client pricing-calculator and server resolveSubscriptionSubtotal", async () => {
      // Simulate DB returning null for SAR config (tests aligned fallback 3.7508) and USD-first priority over SAR
      vi.mocked(prisma.currencyConfig.findUnique).mockResolvedValue(null);

      for (const code of ["EUR", "KWD"] as const) {
        const rate = DEFAULT_CHECKOUT_CURRENCIES.find((c) => c.code === code)!.rate;
        const clientMonthly = resolvePlanPriceAmount({
          planSlug: "pro",
          prices: MOCK_PRO_PRICES,
          cycle: "MONTHLY",
          targetCurrency: code,
          currencies: DEFAULT_CHECKOUT_CURRENCIES,
        });
        const serverMonthly = await resolveSubscriptionSubtotal({
          planSlug: "pro",
          prices: MOCK_PRO_PRICES,
          cycle: "MONTHLY",
          currency: code,
          usdToTarget: rate,
        });
        expect(serverMonthly).toBe(clientMonthly);

        const clientYearly = resolvePlanPriceAmount({
          planSlug: "pro",
          prices: MOCK_PRO_PRICES,
          cycle: "YEARLY",
          targetCurrency: code,
          currencies: DEFAULT_CHECKOUT_CURRENCIES,
        });
        const serverYearly = await resolveSubscriptionSubtotal({
          planSlug: "pro",
          prices: MOCK_PRO_PRICES,
          cycle: "YEARLY",
          currency: code,
          usdToTarget: rate,
        });
        expect(serverYearly).toBe(clientYearly);
      }
    });
  });
});
