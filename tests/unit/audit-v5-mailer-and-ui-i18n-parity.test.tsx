import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const { mockPrisma, mockSendEmail } = vi.hoisted(() => ({
  mockPrisma: {
    digitalOrder: { count: vi.fn(), findMany: vi.fn() },
    user: { findUnique: vi.fn() },
  },
  mockSendEmail: vi.fn().mockResolvedValue({ sent: true }),
}));

vi.mock("@/shared/db", () => ({ prisma: mockPrisma }));
vi.mock("@/shared/lib/mailer", async (orig) => {
  const actual = await orig<typeof import("@/shared/lib/mailer")>();
  return {
    ...actual,
    sendTransactionalEmail: mockSendEmail,
  };
});

import { I18nProvider } from "@/shared/i18n";
import { buildBroadcastHtml } from "@/features/newsletter/server/broadcast-html";
import { buildMembershipRenewalEmail } from "@/features/courses/server/membership-renewal.service";
import { sendCourseOrBundleAccessEmail } from "@/features/products/server/order-access-email.helper";
import { PhoneBrowserBar } from "@/shared/ui/phone/PhoneBrowserBar";
import { FloatingMetricCards } from "@/shared/ui/phone/FloatingMetricCards";
import { PlanPricingCard } from "@/features/admin/components/payments/tabs/plans/PlanPricingCard";
import { BioNewsletterCard } from "@/features/bio/components/BioNewsletterCard";
import { BioStoreProductCard } from "@/features/bio/components/BioStoreProductCard";
import { getAccentContrastTextClass } from "@/shared/i18n/utils/accent-contrast";

describe("Plan 7 Task 5: Multilingual Mailer, UI/Phone/Plan i18n Parity & Accent Contrast", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("builds EN and FR newsletter broadcasts and renewal emails with dir=ltr and localized strings", async () => {
    const enBroadcast = buildBroadcastHtml({
      creatorName: "Studio",
      subject: "Launch",
      content: "Hello world",
      unsubscribeUrl: "https://anlinks.dev/unsub",
      locale: "en",
    });
    expect(enBroadcast).toContain('dir="ltr"');
    expect(enBroadcast).toContain("Unsubscribe");
    expect(enBroadcast).not.toMatch(/[\u0600-\u06FF]/);

    const frRenewal = buildMembershipRenewalEmail("Design Pro", "2026-12-31", "fr");
    expect(frRenewal).toContain('dir="ltr"');
    expect(frRenewal).toContain("renouvellement");
    expect(frRenewal).not.toMatch(/[\u0600-\u06FF]/);

    await sendCourseOrBundleAccessEmail({
      buyerEmail: "buyer@example.com",
      productTitle: "Next.js Course",
      coursePortalUrl: "/learn/p1",
      bundleDeliverables: [],
      locale: "en",
    });
    expect(mockSendEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        html: expect.stringContaining('dir="ltr"'),
        subject: expect.stringContaining("Next.js Course"),
      })
    );
    expect(mockSendEmail.mock.calls[0][0].subject).not.toMatch(/[\u0600-\u06FF]/);
  });

  it("renders PhoneBrowserBar, FloatingMetricCards, and PlanPricingCard without Arabic strings under EN locale", () => {
    const phoneHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <div>
          <PhoneBrowserBar username="ammar" />
          <FloatingMetricCards />
        </div>
      </I18nProvider>
    );
    expect(phoneHtml).not.toMatch(/[\u0600-\u06FF]/);

    const planHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <PlanPricingCard
          plan={{
            id: "p_pro",
            slug: "pro",
            nameAr: "محترف",
            nameEn: "Pro Creator",
            descriptionAr: "وصف عربي فقط",
            badgeAr: "الأكثر شعبية",
            isActive: true,
            prices: [],
            quotas: {
              maxLinks: 50,
              allowCustomDomain: true,
              allowRemoveBranding: true,
              allowAdvancedThemes: true,
              allowDetailedAnalytics: true,
              allowPrioritySupport: true,
              customCssAllowed: false,
              storeCommissionRate: 5,
            },
          } as never}
          cycle="MONTHLY"
          isDeleting={false}
          onEdit={vi.fn()}
          onDelete={vi.fn()}
        />
      </I18nProvider>
    );
    expect(planHtml).not.toContain("وصف عربي فقط");
    expect(planHtml).toContain("Most Popular");
  });

  it("applies readable contrast classes for light and dark custom accents in bio storefront and newsletter cards", () => {
    expect(getAccentContrastTextClass("#4edea3")).toBe("text-slate-950");
    expect(getAccentContrastTextClass("#1e293b")).toBe("text-white");

    const nlHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <BioNewsletterCard username="ammar" displayName="Ammar" accentColor="#4edea3" />
      </I18nProvider>
    );
    expect(nlHtml).toContain("text-slate-950");

    const darkBtnHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <BioStoreProductCard
          username="ammar"
          product={{
            id: "p1",
            title: "Guide",
            price: 10,
            currency: "USD",
            productType: "DIGITAL",
            salesCount: 0,
          }}
          effectiveAccent="#1e293b"
          displayCurrency="USD"
          isBuying={false}
          itemReceipt={null}
          gatewayCode="MOYASAR"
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
      </I18nProvider>
    );
    expect(darkBtnHtml).toContain("text-white");
  });
});
