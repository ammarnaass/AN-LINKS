import { describe, it, expect, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { LandingMobileDrawer } from "@/features/landing/components/LandingMobileDrawer";
import { LandingHeader } from "@/features/landing/components/LandingHeader";
import { LandingFooter } from "@/features/landing/components/LandingFooter";
import { FeaturesDetailGrid } from "@/features/landing/components/FeaturesDetailGrid";
import { FeaturesSection } from "@/features/landing/components/FeaturesSection";
import { TemplateGallerySection } from "@/features/landing/components/TemplateGallerySection";
import { PricingBannerSection } from "@/features/landing/components/PricingBannerSection";
import { TestimonialsSection } from "@/features/landing/components/TestimonialsSection";
import { FaqSection } from "@/features/landing/components/FaqSection";

vi.mock("@/shared/i18n", () => ({
  useTranslation: () => ({
    t: (key: string) => {
      const map: Record<string, string> = {
        "nav.features": "المميزات",
        "nav.liveDemos": "قوالب بانتو",
        "nav.pricing": "الأسعار",
        "nav.testimonials": "آراء العملاء",
        "nav.faq": "الأسئلة الشائعة",
        "nav.login": "تسجيل الدخول",
        "nav.startFree": "ابدأ مجاناً",
        "nav.dashboard": "لوحة التحكم",
        "nav.drawerLabel": "قائمة التنقل الجانبية",
        "nav.closeMenu": "إغلاق القائمة",
        "nav.openMenu": "فتح القائمة الجانبية",
        "nav.sectionsTitle": "أقسام المنصة",
        "nav.appearanceAndLanguage": "المظهر واللغة:",
        "common.learnMore": "اكتشف المزيد",
      };
      return map[key] || key;
    },
    locale: "ar",
    direction: "rtl",
    isRtl: true,
    locales: [
      { code: "ar", name: "العربية", dir: "rtl" },
      { code: "en", name: "English", dir: "ltr" },
    ],
    setLocale: vi.fn(),
  }),
}));

vi.mock("@/features/auth", () => ({
  useCurrentUser: () => ({
    isAuthenticated: false,
    isLoading: false,
    isAdmin: false,
    user: null,
  }),
  UserNavDropdown: () => null,
}));

describe("Landing Mobile Drawer & Navigation Anchors Suite", () => {
  it("renders nothing when isOpen is false", () => {
    const html = renderToStaticMarkup(
      <LandingMobileDrawer isOpen={false} onClose={vi.fn()} />
    );
    expect(html).toBe("");
  });

  it("renders complete navigation drawer with root-relative section links when isOpen is true", () => {
    const html = renderToStaticMarkup(
      <LandingMobileDrawer isOpen={true} onClose={vi.fn()} />
    );

    expect(html).toContain('role="dialog"');
    expect(html).toContain("قائمة التنقل الجانبية");

    expect(html).toContain('href="/#features"');
    expect(html).toContain('href="/#live-demos"');
    expect(html).toContain('href="/#pricing"');
    expect(html).toContain('href="/#testimonials"');
    expect(html).toContain('href="/#faq"');
    expect(html).not.toContain('href="#"');

    expect(html).toContain("المميزات");
    expect(html).toContain("قوالب بانتو");
    expect(html).toContain("الأسعار");
    expect(html).toContain('href="/login"');
    expect(html).toContain('href="/register"');
  });

  it("renders LandingHeader with root-relative section anchors and zero # placeholders", () => {
    const html = renderToStaticMarkup(<LandingHeader />);
    expect(html).toContain('href="/#features"');
    expect(html).toContain('href="/#live-demos"');
    expect(html).toContain('href="/#pricing"');
    expect(html).toContain('href="/#testimonials"');
    expect(html).toContain('href="/#faq"');
    expect(html).not.toContain('href="#"');
  });

  it("renders LandingFooter with root-relative anchors and zero dead href='#' links", () => {
    const html = renderToStaticMarkup(<LandingFooter />);
    expect(html).toContain('href="/#features"');
    expect(html).toContain('href="/#live-demos"');
    expect(html).toContain('href="/#pricing"');
    expect(html).toContain('href="/#faq"');
    expect(html).not.toContain('href="#"');
  });

  it("renders FeaturesDetailGrid with real interactive links and no hardcoded dir='rtl'", () => {
    const html = renderToStaticMarkup(<FeaturesDetailGrid />);
    expect(html).not.toContain('href="#"');
    expect(html).not.toMatch(/<section[^>]*dir="rtl"/);
    expect(html).toMatch(/<a[^>]*href="\/(pricing|register|#)/);
  });

  it("verifies home landing sections define matching target IDs", () => {
    expect(renderToStaticMarkup(<FeaturesSection />)).toContain('id="features"');
    expect(renderToStaticMarkup(<TemplateGallerySection />)).toContain('id="live-demos"');
    expect(renderToStaticMarkup(<PricingBannerSection />)).toContain('id="pricing"');
    expect(renderToStaticMarkup(<TestimonialsSection />)).toContain('id="testimonials"');
    expect(renderToStaticMarkup(<FaqSection />)).toContain('id="faq"');
  });
});
