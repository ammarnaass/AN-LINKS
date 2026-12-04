import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nProvider } from "@/shared/i18n";
import { PricingCard } from "@/features/landing/components/PricingCard";
import { PricingBannerSection } from "@/features/landing/components/PricingBannerSection";
import { PRICING_PLANS } from "@/features/landing/constants/pricing-plans";
import { CheckoutPaymentPanel } from "@/features/subscriptions/components/CheckoutPaymentPanel";
import { computeSubscriptionPricingBreakdown } from "@/features/subscriptions/utils/pricing-calculator";
import { AdminUsersTab } from "@/features/admin/components/AdminUsersTab";
import { AdminSidebar } from "@/features/admin/components/AdminSidebar";
import { BioStoreProductCard } from "@/features/bio/components/BioStoreProductCard";
import { CoursePortalView } from "@/features/courses/components/CoursePortalView";
import { useSession } from "next-auth/react";
import { setAuthCache } from "@/features/auth/hooks/useCurrentUser";

vi.mock("next-auth/react", () => ({
  useSession: vi.fn(),
  signIn: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/pricing",
}));

describe("Plan 3 Final Fix Wave Regression Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("localizes authenticated CTAs in PricingCard and PricingBannerSection for AR, EN, and FR", () => {
    setAuthCache({ id: "u1", username: "sara", role: "USER", name: "Sara" });
    vi.mocked(useSession).mockReturnValue({
      data: { user: { username: "sara", role: "USER" } },
      status: "authenticated",
    } as any);

    const freePlan = PRICING_PLANS.find((p) => p.id === "free")!;
    const proPlan = PRICING_PLANS.find((p) => p.id === "pro")!;

    const enCardFree = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <PricingCard plan={freePlan} isYearly={false} />
      </I18nProvider>
    );
    expect(enCardFree).toContain("Dashboard");
    expect(enCardFree).not.toContain("لوحة التحكم");

    const enCardPro = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <PricingCard plan={proPlan} isYearly={false} />
      </I18nProvider>
    );
    expect(enCardPro).toContain("Upgrade &amp; Subscribe");
    expect(enCardPro).not.toContain("الترقية والاشتراك");

    const frCardFree = renderToStaticMarkup(
      <I18nProvider initialLocale="fr">
        <PricingCard plan={freePlan} isYearly={false} />
      </I18nProvider>
    );
    expect(frCardFree).toContain("Tableau de bord");
    expect(frCardFree).not.toContain("لوحة التحكم");

    const frBanner = renderToStaticMarkup(
      <I18nProvider initialLocale="fr">
        <PricingBannerSection />
      </I18nProvider>
    );
    expect(frBanner).toContain("Tableau de bord");
    expect(frBanner).not.toContain("لوحة التحكم");
    expect(frBanner).not.toContain("الترقية والاشتراك الآن");

    const enBanner = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <PricingBannerSection />
      </I18nProvider>
    );
    expect(enBanner).toContain("Dashboard");
    expect(enBanner).toContain("Upgrade");
    expect(enBanner).not.toContain("لوحة التحكم");
  });

  it("renders dynamic VAT percentage in CheckoutPaymentPanel (0% vs 15%)", () => {
    const baseCheckout = {
      isYearly: false,
      setIsYearly: vi.fn(),
      selectedGateway: "mada",
      setSelectedGateway: vi.fn(),
      selectedCurrencyCode: "SAR",
      setSelectedCurrencyCode: vi.fn(),
      liveCurrencies: [{ code: "SAR", symbol: "ر.س", rate: 3.7508 }],
      activeCurrency: { code: "SAR", symbol: "ر.س", rate: 3.7508 },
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
      breakdown: computeSubscriptionPricingBreakdown({ subtotal: 49, vatRate: 0 }),
      handleValidateCoupon: vi.fn(),
      handleCheckout: vi.fn(),
    };

    const htmlZeroVat = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <CheckoutPaymentPanel checkout={baseCheckout} />
      </I18nProvider>
    );
    expect(htmlZeroVat).toContain("0% VAT");
    expect(htmlZeroVat).not.toContain("15% VAT");

    const htmlWithVat = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <CheckoutPaymentPanel
          checkout={{
            ...baseCheckout,
            breakdown: computeSubscriptionPricingBreakdown({ subtotal: 49, vatRate: 0.15 }),
          }}
        />
      </I18nProvider>
    );
    expect(htmlWithVat).toContain("15% VAT");
  });

  it("renders AdminUsersTab pagination controls and AdminSidebar total count for >50 users", () => {
    const sampleUsers = Array.from({ length: 50 }, (_, idx) => ({
      id: `u_${idx + 1}`,
      email: `user${idx + 1}@anlinks.dev`,
      username: `user_${idx + 1}`,
      role: "USER",
      isSuspended: false,
      createdAt: new Date().toISOString(),
      displayName: `مستخدم ${idx + 1}`,
      location: null,
      linksCount: 1,
      reportsCount: 0,
    }));

    const tabHtml = renderToStaticMarkup(
      <AdminUsersTab
        users={sampleUsers}
        onToggleSuspend={vi.fn()}
        onToggleRole={vi.fn()}
        pagination={{ page: 1, pageSize: 50, totalCount: 125, totalPages: 3 }}
        onPageChange={vi.fn()}
      />
    );
    expect(tabHtml).toContain("125");
    expect(tabHtml).toContain("1 / 3");
    expect(tabHtml).toContain("السابق");
    expect(tabHtml).toContain("التالي");

    const sidebarHtml = renderToStaticMarkup(
      <AdminSidebar activeTab="users" onTabChange={vi.fn()} usersCount={125} />
    );
    expect(sidebarHtml).toContain("125");
  });

  it("hides CoursePortalView completion toggle when token is missing even if hasAccess is true", () => {
    const lesson = {
      id: "les_1",
      moduleId: "mod_1",
      title: "الدرس الأول",
      videoUrl: null,
      contentMarkdown: "محتوى الدرس",
      durationMinutes: 5,
      position: 0,
      isFreePreview: false,
    };
    const html = renderToStaticMarkup(
      <I18nProvider initialLocale="ar">
        <CoursePortalView
          productId="course_1"
          portal={{
            productId: "course_1",
            title: "دورة",
            productType: "COURSE",
            price: 50,
            currency: "SAR",
            hasAccess: true,
            completedLessonIds: [],
            modules: [{ id: "mod_1", productId: "course_1", title: "الوحدة 1", position: 0, lessons: [lesson] }],
          }}
          activeLesson={lesson}
          loading={false}
          error={null}
          showCert={false}
          onRetry={vi.fn()}
          onSelectLesson={vi.fn()}
          onToggleComplete={vi.fn()}
          onOpenCert={vi.fn()}
          onCloseCert={vi.fn()}
        />
      </I18nProvider>
    );
    expect(html).not.toContain("تحديد كمكتمل");
  });

  it("uses logical text-start/text-end in BioStoreProductCard instead of text-right/text-left", () => {
    const html = renderToStaticMarkup(
      <BioStoreProductCard
        username="sara"
        product={{ id: "prod_1", title: "قالب احترافي", description: "وصف", price: 49, currency: "SAR", productType: "DIGITAL_FILE", salesCount: 0, isActive: true } as any}
        effectiveAccent="#10b981"
        displayCurrency="SAR"
        isBuying={false}
        itemReceipt={null}
        gatewayCode="mada"
        onGatewayChange={vi.fn()}
        buyerEmail=""
        onBuyerEmailChange={vi.fn()}
        buyerPhone=""
        onBuyerPhoneChange={vi.fn()}
        couponCode=""
        onCouponCodeChange={vi.fn()}
        onApplyCoupon={vi.fn()}
        couponDiscount={0}
        couponMessage={null}
        includeOrderBump={false}
        onToggleOrderBump={vi.fn()}
        isProcessing={false}
        error={null}
        onOpenCheckout={vi.fn()}
        onReviewClick={vi.fn()}
        onCheckoutSubmit={vi.fn()}
      />
    );
    expect(html).toContain("text-start");
    expect(html).toContain("text-end");
    expect(html).not.toContain("text-right");
    expect(html).not.toContain("text-left");
  });
});
