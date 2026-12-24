import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";
import { LandingHeader } from "@/features/landing/components/LandingHeader";
import { BioOwnerBar } from "@/features/bio/components/BioOwnerBar";
import { PricingCard } from "@/features/landing/components/PricingCard";
import { SubscriptionCheckoutModal } from "@/features/landing/components/SubscriptionCheckoutModal";
import { PRICING_PLANS } from "@/features/landing/constants/pricing-plans";
import { getLandingContent } from "@/features/landing/constants/i18n";
import { CheckoutPageClient } from "@/features/subscriptions/components/CheckoutPageClient";
import { middleware } from "@/middleware";
import { UserCurrencyProvider } from "@/shared/currency/UserCurrencyProvider";
import { resolveCurrencySpec } from "@/shared/lib/money";
import { toPublicCurrencyDTO } from "@/shared/server/currency-catalog.server";
import { useSession } from "next-auth/react";
import { setAuthCache } from "@/features/auth/hooks/useCurrentUser";

// Mock Next.js routing and NextAuth
vi.mock("next-auth/react", () => ({
  useSession: vi.fn(),
  signIn: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock("next-auth/jwt", () => ({
  getToken: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/pricing",
}));

describe("Subscription Checkout Flow & Header Plan Badge Suite", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("Header Subscription Badge Placement", () => {
    it("renders DashboardPlanBadge in LandingHeader when user is authenticated", () => {
      setAuthCache({
        id: "u_creator",
        username: "sara_design",
        role: "USER",
        name: "سارة",
      });

      vi.mocked(useSession).mockReturnValue({
        data: { user: { username: "sara_design", role: "USER" } },
        status: "authenticated",
      } as any);

      const html = renderToStaticMarkup(<LandingHeader />);
      // Should contain the plan badge container and popover trigger
      expect(html).toContain('title="الاشتراك الشهري والخطة:');
      expect(html).toContain('href="/dashboard"');
    });

    it("renders DashboardPlanBadge in BioOwnerBar on creator page", () => {
      setAuthCache({
        id: "u_creator",
        username: "sara_design",
        role: "USER",
        name: "سارة",
      });

      vi.mocked(useSession).mockReturnValue({
        data: { user: { username: "sara_design", role: "USER" } },
        status: "authenticated",
      } as any);

      const html = renderToStaticMarkup(<BioOwnerBar username="sara_design" />);
      expect(html).toContain("أنت تتصفح صفحتك الشخصية كصانع محتوى");
      expect(html).toContain('title="الاشتراك الشهري والخطة:');
      expect(html).toContain('href="/dashboard"');
    });
  });

  describe("PricingCard Subscription Action", () => {
    it("displays upgrade button text when authenticated on paid plan", () => {
      setAuthCache({
        id: "u_creator",
        username: "sara_design",
        role: "USER",
        name: "سارة",
      });

      vi.mocked(useSession).mockReturnValue({
        data: { user: { username: "sara_design", role: "USER" } },
        status: "authenticated",
      } as any);

      const proPlan = PRICING_PLANS.find((p) => p.id === "pro")!;
      const html = renderToStaticMarkup(<PricingCard plan={proPlan} isYearly={false} />);
      expect(html).toContain("الترقية والاشتراك في الخطة");
    });

    it("displays guest register text when unauthenticated", () => {
      setAuthCache(null as any);
      vi.mocked(useSession).mockReturnValue({
        data: null,
        status: "unauthenticated",
      } as any);

      const proPlan = PRICING_PLANS.find((p) => p.id === "pro")!;
      const html = renderToStaticMarkup(
        <PricingCard plan={proPlan} isYearly={false} currencyCode="USD" currencySymbol="$" />
      );
      expect(html).toContain(proPlan.ctaText);
      expect(html).toContain("14");
      expect(html).toContain("$");

      const sarHtml = renderToStaticMarkup(
        <PricingCard plan={proPlan} isYearly={false} currencyCode="SAR" currencySymbol="ر.س" />
      );
      expect(sarHtml).toContain("52.51");
      expect(sarHtml).toContain("ر.س");
    });

    it("renders live PlanPrice override in PricingCard and SubscriptionCheckoutModal", () => {
      const proPlan = PRICING_PLANS.find((p) => p.id === "pro")!;
      const cardHtml = renderToStaticMarkup(
        <PricingCard
          plan={proPlan}
          isYearly={false}
          currencyCode="SAR"
          currencySymbol="ر.س"
          livePrices={[{ currency: "SAR", billingCycle: "MONTHLY", amount: 59, isActive: true }]}
        />
      );
      expect(cardHtml).toContain("59");
      expect(cardHtml).toContain("ر.س");

      const modalHtml = renderToStaticMarkup(
        <SubscriptionCheckoutModal
          isOpen={true}
          onClose={() => {}}
          plan={proPlan}
          initialCurrencyCode="SAR"
          livePlans={[
            {
              slug: "pro",
              prices: [{ currency: "SAR", billingCycle: "MONTHLY", amount: 100, isActive: true }],
            },
          ]}
        />
      );
      expect(modalHtml).toContain("100");
      expect(modalHtml).toContain("15");
      expect(modalHtml).toContain("115");
    });
  });

  describe("SubscriptionCheckoutModal UI", () => {
    it("renders plan details and all supported payment gateways", () => {
      const proPlan = PRICING_PLANS.find((p) => p.id === "pro")!;
      const html = renderToStaticMarkup(
        <SubscriptionCheckoutModal
          isOpen={true}
          onClose={() => {}}
          plan={proPlan}
          initialCurrencyCode="SAR"
        />
      );

      expect(html).toContain("إتمام الاشتراك والدفع");
      expect(html).toContain(proPlan.name);
      expect(html).toContain("مدى (Mada)");
      expect(html).toContain("Apple Pay");
      expect(html).toContain("STC Pay");
      expect(html).toContain("بطاقة ائتمانية");
      expect(html).toContain("تمارا");
      expect(html).toContain("تابي");
      expect(html).toContain("دفع مشفر وآمن 100%");
      // 15% VAT breakdown & coupon apply control must match /checkout ($14 USD converted to 52.51 SAR)
      expect(html).toContain("15% VAT");
      expect(html).toContain("52.51");
      expect(html).toContain("7.88");
      expect(html).toContain("60.39");
      expect(html).toContain("تطبيق");
    });

    it("returns null when isOpen is false", () => {
      const proPlan = PRICING_PLANS.find((p) => p.id === "pro")!;
      const html = renderToStaticMarkup(
        <SubscriptionCheckoutModal isOpen={false} onClose={() => {}} plan={proPlan} />
      );
      expect(html).toBe("");
    });
  });

  describe("CheckoutPageClient & Modal Parity + Free Plan FAQ Limit", () => {
    it("renders CheckoutPageClient with canonical SAR price and 15% VAT breakdown", () => {
      setAuthCache({
        id: "u_creator",
        username: "sara_design",
        role: "USER",
        name: "سارة",
      });
      vi.mocked(useSession).mockReturnValue({
        data: { user: { username: "sara_design", role: "USER" } },
        status: "authenticated",
      } as any);

      const sarSpec = resolveCurrencySpec("SAR");
      const html = renderToStaticMarkup(
        <UserCurrencyProvider
          initialCurrencyCode="SAR"
          initialBaseCurrency="SAR"
          initialCurrencies={[
            toPublicCurrencyDTO({ ...sarSpec, isBaseCurrency: true }),
          ]}
        >
          <CheckoutPageClient />
        </UserCurrencyProvider>
      );
      expect(html).toContain("15% VAT");
      expect(html).toContain("52.51");
      expect(html).toContain("7.88");
      expect(html).toContain("60.39");
      expect(html).toContain("تطبيق");
    });

    it("matches the 15-link Free plan limit in AR, EN, and FR FAQs", () => {
      const arFaq = getLandingContent("ar").faq.items[0].answer;
      const enFaq = getLandingContent("en").faq.items[0].answer;
      const frFaq = getLandingContent("fr").faq.items[0].answer;

      expect(arFaq).toContain("15");
      expect(arFaq).not.toContain("روابط غير محدودة");
      expect(enFaq).toContain("15");
      expect(enFaq.toLowerCase()).not.toContain("unlimited links");
      expect(frFaq).toContain("15");
      expect(frFaq.toLowerCase()).not.toContain("liens illimités");
    });
  });

  describe("Middleware Checkout Routing", () => {
    it("redirects authenticated user from /register?plan=pro directly to /checkout?plan=pro", async () => {
      const { getToken } = await import("next-auth/jwt");
      vi.mocked(getToken).mockResolvedValueOnce({
        sub: "u123",
        role: "USER",
        email: "user@example.com",
      } as any);

      const req = new NextRequest("http://localhost:3000/register?plan=pro");
      const res = await middleware(req);

      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toContain("/checkout?plan=pro");
    });

    it("redirects unauthenticated user accessing /checkout directly to /login", async () => {
      const { getToken } = await import("next-auth/jwt");
      vi.mocked(getToken).mockResolvedValueOnce(null);

      const req = new NextRequest("http://localhost:3000/checkout?plan=pro");
      const res = await middleware(req);

      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toContain("/login?callbackUrl=%2Fcheckout%3Fplan%3Dpro");
    });
  });
});
