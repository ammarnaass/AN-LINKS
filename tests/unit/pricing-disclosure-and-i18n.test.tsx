import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nProvider, Locale } from "@/shared/i18n";
import {
  PricingBannerSection,
  PricingHeader,
  PricingCard,
  PricingComparisonTable,
  PricingFaq,
  LandingFooter,
  SubscriptionCheckoutModal,
  PRICING_PLANS,
} from "@/features/landing";
import { getLandingContent } from "@/features/landing/constants/i18n";
import { CheckoutPageClient } from "@/features/subscriptions/components/CheckoutPageClient";
import { CheckoutPaymentPanel } from "@/features/subscriptions/components/CheckoutPaymentPanel";
import { getCheckoutCopy } from "@/features/subscriptions/utils/checkout-copy";
import { computeSubscriptionPricingBreakdown } from "@/features/subscriptions/utils/pricing-calculator";
import { useSession } from "next-auth/react";
import { setAuthCache } from "@/features/auth/hooks/useCurrentUser";

let mockSearchParams = new URLSearchParams();

vi.mock("next-auth/react", () => ({
  useSession: vi.fn(),
  signIn: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => mockSearchParams,
  usePathname: () => "/pricing",
}));

function makeMockCheckout() {
  return {
    isYearly: true,
    setIsYearly: vi.fn(),
    selectedGateway: "mada",
    setSelectedGateway: vi.fn(),
    selectedCurrencyCode: "SAR",
    setSelectedCurrencyCode: vi.fn(),
    liveCurrencies: [{ code: "SAR", symbol: "ر.س", rate: 3.7508, flag: "🇸🇦" }],
    activeCurrency: { code: "SAR", symbol: "ر.س", rate: 3.7508, flag: "🇸🇦" },
    couponCode: "",
    setCouponCode: vi.fn(),
    appliedCoupon: null,
    couponStatusMsg: null,
    isValidatingCoupon: false,
    isSubmitting: false,
    errorMessage: null,
    setErrorMessage: vi.fn(),
    isSuccess: false,
    setIsSuccess: vi.fn(),
    monthlySubtotal: 49,
    yearlyMonthlyEquiv: 41,
    breakdown: computeSubscriptionPricingBreakdown({ subtotal: 490, vatRate: 0.15 }),
    handleValidateCoupon: vi.fn(),
    handleCheckout: vi.fn(),
  };
}

describe("Pricing Transparency, Live Parity, Footer Targets & Full AR/EN/FR i18n", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchParams = new URLSearchParams();
    setAuthCache({ id: "u1", username: "sara", role: "USER", name: "Sara" });
    vi.mocked(useSession).mockReturnValue({
      data: { user: { username: "sara", role: "USER" } },
      status: "authenticated",
    } as any);
  });

  it("removes misleading 20% savings & Zero Hidden Fees claims and discloses 15% VAT across ar/en/fr", () => {
    const locales: Locale[] = ["ar", "en", "fr"];
    for (const loc of locales) {
      const pricing = getLandingContent(loc).pricing;
      expect(pricing.save).not.toContain("20%");
      expect(pricing.save).toContain("17%");
      expect(pricing.title).not.toContain("Zero Hidden Fees");
      expect(pricing.title).not.toContain("دون أي تكاليف خفية");
      expect(pricing.title).not.toContain("sans frais cachés");
      expect(pricing.vatDisclosure).toContain("15");
      expect(pricing.tiers.map((t) => t.id)).toEqual(["free", "creator", "pro", "agency"]);
    }

    const frContent = getLandingContent("fr").pricing;
    for (const tier of frContent.tiers) {
      expect(tier.periodMonthly).not.toContain("€");
      expect(tier.periodYearly).not.toContain("€");
    }
  });

  it("renders PricingBannerSection with 4 tiers, VAT disclosure, and no 20% claim in ar/en/fr", () => {
    for (const loc of ["ar", "en", "fr"] as const) {
      const html = renderToStaticMarkup(
        <I18nProvider initialLocale={loc}>
          <PricingBannerSection />
        </I18nProvider>
      );
      expect(html).not.toContain("20%");
      expect(html).toContain("15");
      expect(html).toContain("17%");
    }
  });

  it("localizes PricingHeader, PricingCard, PricingComparisonTable, and PricingFaq in ar, en, and fr", () => {
    const proPlan = PRICING_PLANS.find((p) => p.id === "pro")!;

    const frHeader = renderToStaticMarkup(
      <I18nProvider initialLocale="fr">
        <PricingHeader isYearly={true} onToggleYearly={vi.fn()} />
      </I18nProvider>
    );
    expect(frHeader).not.toContain("استثمر في هويتك الرقمية");
    expect(frHeader).not.toContain("20%");
    expect(frHeader).toContain("17%");
    expect(frHeader).toContain("15");

    const frCard = renderToStaticMarkup(
      <I18nProvider initialLocale="fr">
        <PricingCard plan={proPlan} isYearly={true} />
      </I18nProvider>
    );
    expect(frCard).toContain("/mois");
    expect(frCard).not.toContain("Most Popular");
    expect(frCard).not.toContain("Billed yearly");
    expect(frCard).not.toContain("صانع المحتوى المحترف");
    expect(frCard).toContain("15");

    const enCard = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <PricingCard plan={proPlan} isYearly={true} />
      </I18nProvider>
    );
    expect(enCard).toContain("/mo");
    expect(enCard).toContain("15");

    const frTable = renderToStaticMarkup(
      <I18nProvider initialLocale="fr">
        <PricingComparisonTable />
      </I18nProvider>
    );
    expect(frTable).not.toContain("مقارنة تفصيلية شاملة");
    expect(frTable).toContain("Créateur");

    const frFaq = renderToStaticMarkup(
      <I18nProvider initialLocale="fr">
        <PricingFaq />
      </I18nProvider>
    );
    expect(frFaq).not.toContain("الأسئلة المتكررة");
  });

  it("localizes SubscriptionCheckoutModal, CheckoutPageClient (+ LanguageSwitcher & creator plan), and CheckoutPaymentPanel for fr", () => {
    const proPlan = PRICING_PLANS.find((p) => p.id === "pro")!;
    const frModal = renderToStaticMarkup(
      <I18nProvider initialLocale="fr">
        <SubscriptionCheckoutModal isOpen={true} onClose={vi.fn()} plan={proPlan} />
      </I18nProvider>
    );
    expect(frModal).not.toContain("Complete Subscription");
    expect(frModal).not.toContain("Payment &amp; Invoice Settings");
    expect(frModal).not.toContain("20%");

    mockSearchParams = new URLSearchParams("plan=creator&billing=yearly");
    const frCheckoutPage = renderToStaticMarkup(
      <I18nProvider initialLocale="fr">
        <CheckoutPageClient />
      </I18nProvider>
    );
    expect(frCheckoutPage).toContain('dir="ltr"');
    expect(frCheckoutPage).not.toContain("Back to Pricing");
    expect(frCheckoutPage).not.toContain("صانع المحتوى");
    expect(frCheckoutPage).toContain("🇫🇷");
    expect(frCheckoutPage).toContain("15");

    const frPanel = renderToStaticMarkup(
      <I18nProvider initialLocale="fr">
        <CheckoutPaymentPanel checkout={makeMockCheckout()} />
      </I18nProvider>
    );
    expect(frPanel).not.toContain("Save 20%");
    expect(frPanel).not.toContain("Select payment method");
    expect(frPanel).toContain("17%");

    const frCopy = getCheckoutCopy("fr");
    expect(frCopy.invalidCoupon).toContain("invalide");
    expect(frCopy.couponApplied("50%")).toContain("50%");
    expect(frCopy.checkoutFailed).toContain("Échec");
  });

  it("routes LandingFooter contact and custom domains cleanly without sending them to /pricing", () => {
    const enFooter = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <LandingFooter />
      </I18nProvider>
    );
    expect(enFooter).not.toMatch(/href="\/pricing"[^>]*>Contact Us/);
    expect(enFooter).not.toMatch(/href="\/pricing"[^>]*>Custom Domains/);
    expect(enFooter).toContain('href="mailto:support@anlinks.dev"');
    expect(enFooter).toContain('href="/features#custom-domain"');
  });

  it("deletes dead landing-pricing.ts and removes dead sub-accounts icon key in FeaturesDetailGrid", () => {
    const root = process.cwd();
    expect(fs.existsSync(path.join(root, "src/features/landing/constants/landing-pricing.ts"))).toBe(false);
    const barrel = fs.readFileSync(path.join(root, "src/features/landing/index.ts"), "utf8");
    expect(barrel).not.toContain("landing-pricing");
    const grid = fs.readFileSync(path.join(root, "src/features/landing/components/FeaturesDetailGrid.tsx"), "utf8");
    expect(grid).not.toContain("sub-accounts");
  });
});
