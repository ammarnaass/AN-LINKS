import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as fs from "node:fs";
import * as path from "node:path";
import { I18nProvider, toIntlLocale } from "@/shared/i18n";
import { CertificateVerificationView } from "@/features/courses/components/CertificateVerificationView";
import { MediaKitView } from "@/features/bio/components/MediaKitView";
import { BioStoreProductCard } from "@/features/bio/components/BioStoreProductCard";
import { BookingClientForm } from "@/features/bio/components/booking/BookingClientForm";
import { BookingConfirmationStep } from "@/features/bio/components/booking/BookingConfirmationStep";
import { CoursePortalView } from "@/features/courses/components/CoursePortalView";
import { CourseCertificateModal } from "@/features/courses/components/CourseCertificateModal";
import { LessonQuizPanel } from "@/features/courses/components/LessonQuizPanel";
import { ClientBookingSummaryCard } from "@/features/appointments/components/ClientBookingSummaryCard";
import { ClientCancelModal } from "@/features/appointments/components/ClientCancelModal";
import { ClientRescheduleModal } from "@/features/appointments/components/ClientRescheduleModal";
import { QrShareModal } from "@/features/bio/components/QrShareModal";
import { ReportModal } from "@/features/bio/components/ReportModal";
import { BioStoreCategoryTabs } from "@/features/bio/components/BioStoreCategoryTabs";
import { BioBookingCard } from "@/features/bio/components/booking/BioBookingCard";
import { BioAiAgentWidget } from "@/features/bio/components/BioAiAgentWidget";
import { LinkButton } from "@/features/bio/components/LinkButton";
import { LinkGateModal } from "@/features/bio/components/LinkGateModal";
import { ProductReviewsModal } from "@/features/bio/components/ProductReviewsModal";
import { MediaKitInquiryForm } from "@/features/bio/components/MediaKitInquiryForm";
import { BioNewsletterCard } from "@/features/bio/components/BioNewsletterCard";
import { BioGatedMediaCard } from "@/features/bio/components/BioGatedMediaCard";
import { NfcOrderModal } from "@/features/nfc-card/components/NfcOrderModal";
import BuyerLibraryPage from "@/app/(public)/library/page";

vi.mock("next/navigation", () => ({
  usePathname: () => "/library",
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

const ARABIC_RE = /[\u0600-\u06FF]/;

describe("Task 3: Public Portals & Bio i18n / RTL-LTR / Modal A11y", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("maps locales cleanly via toIntlLocale helper", () => {
    expect(toIntlLocale("ar")).toBe("ar-SA");
    expect(toIntlLocale("en")).toBe("en-US");
    expect(toIntlLocale("fr")).toBe("fr-FR");
  });

  it("renders public portals and bio components with dir=ltr and zero Arabic text when locale is en or fr", () => {
    for (const locale of ["en", "fr"] as const) {
      const courseHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <CoursePortalView
            productId="course_1"
            token="tok_1"
            loading={false}
            error={null}
            showCert={false}
            onRetry={vi.fn()}
            onSelectLesson={vi.fn()}
            onToggleComplete={vi.fn()}
            onOpenCert={vi.fn()}
            onCloseCert={vi.fn()}
            activeLesson={{
              id: "l1",
              moduleId: "m1",
              title: "Intro Lesson",
              durationMinutes: 10,
              position: 0,
              isFreePreview: true,
              contentMarkdown: "Welcome to the course",
              quizJson: {
                question: "What is 2+2?",
                options: ["3", "4"],
                correctIndex: 1,
              },
            }}
            portal={{
              productId: "course_1",
              title: "Systems Course",
              productType: "COURSE",
              price: 100,
              currency: "SAR",
              hasAccess: true,
              completedLessonIds: ["l1"],
              modules: [
                {
                  id: "m1",
                  productId: "course_1",
                  title: "Module 1",
                  position: 0,
                  lessons: [
                    {
                      id: "l1",
                      moduleId: "m1",
                      title: "Intro Lesson",
                      durationMinutes: 10,
                      position: 0,
                      isFreePreview: true,
                    },
                  ],
                },
              ],
            }}
          />
        </I18nProvider>
      );
      expect(courseHtml).toContain('dir="ltr"');
      expect(courseHtml).not.toContain('dir="rtl"');
      expect(courseHtml).not.toMatch(ARABIC_RE);

      const certModalHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <CourseCertificateModal
            isOpen={true}
            onClose={vi.fn()}
            productId="course_1"
            token="tok_1"
            courseTitle="Systems Course"
          />
        </I18nProvider>
      );
      expect(certModalHtml).toContain('dir="ltr"');
      expect(certModalHtml).not.toContain('dir="rtl"');
      expect(certModalHtml).not.toMatch(ARABIC_RE);

      const quizHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <LessonQuizPanel
            quiz={{ question: "Best choice?", options: ["Option A", "Option B"], correctIndex: 0 }}
          />
        </I18nProvider>
      );
      expect(quizHtml).toContain('dir="ltr"');
      expect(quizHtml).not.toMatch(ARABIC_RE);

      const bookingSummaryHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <ClientBookingSummaryCard
            booking={{
              id: "bk_1",
              clientName: "Alice",
              clientEmail: "alice@example.com",
              startTime: "2028-06-20T10:00:00.000Z",
              endTime: "2028-06-20T10:30:00.000Z",
              status: "CONFIRMED",
              amountPaid: 0,
              currency: "SAR",
              meetingUrl: "https://meet.jit.si/test",
              rescheduleCount: 0,
              service: {
                id: "srv_1",
                title: "Strategy Call",
                durationMinutes: 30,
                price: 0,
                currency: "SAR",
                meetingType: "ONLINE",
                isActive: true,
              },
              creator: {
                username: "sara",
                displayName: "Sara",
                timezone: "UTC",
              },
            }}
            calendarUrls={{
              google: "https://calendar.google.com",
              outlook: "https://outlook.live.com",
              ics: "/api/ics",
            }}
          />
        </I18nProvider>
      );
      expect(bookingSummaryHtml).not.toMatch(ARABIC_RE);

      const libraryHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <BuyerLibraryPage />
        </I18nProvider>
      );
      expect(libraryHtml).toContain('dir="ltr"');
      expect(libraryHtml).not.toContain('dir="rtl"');
      expect(libraryHtml).not.toMatch(ARABIC_RE);

      const certViewHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <CertificateVerificationView
            courseTitle="Systems Course"
            studentName="Alice"
            certificateCode="ANL-CERT-123"
            issuedAt="2026-12-01T00:00:00.000Z"
          />
        </I18nProvider>
      );
      expect(certViewHtml).toContain('dir="ltr"');
      expect(certViewHtml).not.toMatch(ARABIC_RE);

      const mediaKitHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <MediaKitView
            kit={{
              username: "sara",
              displayName: "Sara",
              bio: "Tech creator",
              avatarUrl: null,
              location: "London",
              accentColor: "#4edea3",
              isVerified: true,
              socials: [],
              stats: {
                totalClicks: 1200,
                activeLinksCount: 5,
                activeProductsCount: 2,
                averageRating: 4.9,
                reviewsCount: 10,
              },
              topCountries: [{ country: "US", clicks: 500 }],
              topDevices: [{ device: "MOBILE", clicks: 800 }],
            }}
          />
        </I18nProvider>
      );
      expect(mediaKitHtml).toContain('dir="ltr"');
      expect(mediaKitHtml).not.toMatch(ARABIC_RE);

      const bioSubHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <div>
            <QrShareModal isOpen={true} onClose={vi.fn()} username="sara" displayName="Sara" />
            <ReportModal isOpen={true} onClose={vi.fn()} username="sara" />
            <BioStoreCategoryTabs
              activeCategory="ALL"
              onCategoryChange={vi.fn()}
              searchQuery=""
              onSearchChange={vi.fn()}
              showSearch={true}
              availableTypes={new Set(["DIGITAL", "COURSE", "TIP"])}
              displayCurrency="SAR"
              onCurrencyChange={vi.fn()}
            />
            <BioBookingCard
              username="sara"
              creatorTimezone="UTC"
              services={[
                {
                  id: "srv_1",
                  title: "Discovery Call",
                  durationMinutes: 30,
                  price: 0,
                  currency: "SAR",
                  meetingType: "ONLINE",
                  isActive: true,
                },
              ]}
            />
            <BioAiAgentWidget username="sara" displayName="Sara" />
            <LinkButton
              link={{ id: "l1", title: "Portfolio", url: "https://example.com", isActive: true, position: 0 }}
            />
            <BioNewsletterCard username="sara" displayName="Sara" />
            <MediaKitInquiryForm username="sara" accentColor="#4edea3" />
            <BioGatedMediaCard
              username="sara"
              product={{ id: "p1", title: "Secret Video", price: 50, currency: "SAR" }}
            />
            <BioStoreProductCard
              username="sara"
              product={{
                id: "p2",
                title: "Starter Kit",
                price: 99,
                currency: "SAR",
                productType: "DIGITAL",
                pppEnabled: true,
                isScarcityActive: true,
                flashSalePrice: 59,
                flashSaleEndsAt: new Date(Date.now() + 86_400_000),
                stockLimit: 5,
                salesCount: 2,
              }}
              effectiveAccent="#4edea3"
              displayCurrency="USD"
              isBuying={true}
              itemReceipt={{ productId: "p2", message: "Done", deliveryUrl: "/dl" }}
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
            <BookingClientForm
              service={{
                id: "srv_1",
                title: "Discovery Call",
                durationMinutes: 30,
                price: 50,
                currency: "SAR",
                meetingType: "ONLINE",
                isActive: true,
              }}
              slot={{
                slotDate: "2028-06-20",
                startTime: "10:00",
                endTime: "10:30",
                startDateTime: new Date("2028-06-20T10:00:00Z"),
                endDateTime: new Date("2028-06-20T10:30:00Z"),
                isAvailable: true,
              }}
              creatorTimezone="UTC"
              gateways={[{ code: "mada", nameAr: "مدى", nameEn: "mada", category: "LOCAL", isTestMode: true, supportedCurrencies: ["SAR"] }]}
              onBack={vi.fn()}
              onSubmit={vi.fn()}
              isSubmitting={false}
              accentColor="#4edea3"
            />
            <BookingConfirmationStep
              booking={{
                id: "bk_1",
                clientName: "Alice",
                startTime: "2028-06-20T10:00:00Z",
                meetingType: "ONLINE",
                meetingUrl: "https://meet.jit.si/test",
              }}
              calendarUrls={{ google: "#", outlook: "#", ics: "#" }}
              manageUrl="/bookings/bk_1?token=t"
              creatorTimezone="UTC"
              onReset={vi.fn()}
              accentColor="#4edea3"
            />
          </div>
        </I18nProvider>
      );
      expect(bioSubHtml).not.toMatch(ARABIC_RE);
    }
  });

  it("exposes role=dialog, aria-modal=true, aria-labelledby, and matching heading id across all public/modal dialogs", () => {
    const modals: Array<{ name: string; html: string; titleId: string }> = [
      {
        name: "NfcOrderModal",
        titleId: "nfc-order-modal-title",
        html: renderToStaticMarkup(
          <I18nProvider initialLocale="en">
            <NfcOrderModal isOpen={true} onClose={vi.fn()} />
          </I18nProvider>
        ),
      },
      {
        name: "ProductReviewsModal",
        titleId: "product-reviews-modal-title",
        html: renderToStaticMarkup(
          <I18nProvider initialLocale="en">
            <ProductReviewsModal
              username="sara"
              productId="prod_1"
              productTitle="Digital Guide"
              onClose={vi.fn()}
            />
          </I18nProvider>
        ),
      },
      {
        name: "CourseCertificateModal",
        titleId: "course-certificate-modal-title",
        html: renderToStaticMarkup(
          <I18nProvider initialLocale="en">
            <CourseCertificateModal
              isOpen={true}
              onClose={vi.fn()}
              productId="course_1"
              courseTitle="Systems Course"
            />
          </I18nProvider>
        ),
      },
      {
        name: "LinkGateModal",
        titleId: "link-gate-modal-title",
        html: renderToStaticMarkup(
          <I18nProvider initialLocale="en">
            <LinkGateModal
              isOpen={true}
              onClose={vi.fn()}
              linkId="l1"
              linkTitle="VIP Vault"
              hasPin={true}
              isSensitive={false}
            />
          </I18nProvider>
        ),
      },
      {
        name: "ClientCancelModal",
        titleId: "client-cancel-modal-title",
        html: renderToStaticMarkup(
          <I18nProvider initialLocale="en">
            <ClientCancelModal onClose={vi.fn()} onConfirm={vi.fn()} />
          </I18nProvider>
        ),
      },
      {
        name: "ClientRescheduleModal",
        titleId: "client-reschedule-modal-title",
        html: renderToStaticMarkup(
          <I18nProvider initialLocale="en">
            <ClientRescheduleModal
              username="sara"
              creatorTimezone="UTC"
              service={{
                id: "srv_1",
                title: "Call",
                durationMinutes: 30,
                price: 0,
                currency: "SAR",
                meetingType: "ONLINE",
                isActive: true,
              }}
              onClose={vi.fn()}
              onConfirm={vi.fn()}
            />
          </I18nProvider>
        ),
      },
    ];

    for (const m of modals) {
      expect(m.html, `${m.name} missing role=dialog`).toContain('role="dialog"');
      expect(m.html, `${m.name} missing aria-modal=true`).toContain('aria-modal="true"');
      expect(m.html, `${m.name} missing aria-labelledby=${m.titleId}`).toContain(`aria-labelledby="${m.titleId}"`);
      expect(m.html, `${m.name} missing id=${m.titleId}`).toContain(`id="${m.titleId}"`);
      expect(m.html, `${m.name} leaked Arabic in EN`).not.toMatch(ARABIC_RE);
    }
  });

  it("removes hardcoded dir=rtl, ar-SA, and physical directional CSS from Task 3 target files", () => {
    const files = [
      "src/app/(public)/library/page.tsx",
      "src/app/(public)/certificates/[code]/page.tsx",
      "src/app/(public)/[username]/media-kit/page.tsx",
      "src/features/courses/components/CertificateVerificationView.tsx",
      "src/features/bio/components/MediaKitView.tsx",
      "src/features/bio/components/MediaKitInquiryForm.tsx",
      "src/features/appointments/components/ClientBookingPortal.tsx",
      "src/features/appointments/components/ClientBookingSummaryCard.tsx",
      "src/features/appointments/components/ClientCancelModal.tsx",
      "src/features/appointments/components/ClientRescheduleModal.tsx",
      "src/features/courses/components/CoursePortalView.tsx",
      "src/features/courses/components/CourseCertificateModal.tsx",
      "src/features/courses/components/LessonQuizPanel.tsx",
      "src/features/bio/components/BioOwnerBar.tsx",
      "src/features/bio/components/BioPageContent.tsx",
      "src/features/bio/components/ProfileCard.tsx",
      "src/features/bio/components/SocialIconsRow.tsx",
      "src/features/bio/components/LinkButton.tsx",
      "src/features/bio/components/BentoLinkCard.tsx",
      "src/features/bio/components/LinkGateModal.tsx",
      "src/features/bio/components/QrShareModal.tsx",
      "src/features/bio/components/ReportModal.tsx",
      "src/features/bio/components/BioNewsletterCard.tsx",
      "src/features/bio/components/BioDigitalStoreCard.tsx",
      "src/features/bio/components/BioStoreCategoryTabs.tsx",
      "src/features/bio/components/BioStoreProductCard.tsx",
      "src/features/bio/components/BioProductCheckoutForm.tsx",
      "src/features/bio/components/BioStoreReceiptBanner.tsx",
      "src/features/bio/components/BioGatedMediaCard.tsx",
      "src/features/bio/components/OrderBumpCallout.tsx",
      "src/features/bio/components/ProductReviewsModal.tsx",
      "src/features/bio/components/BioAiAgentWidget.tsx",
      "src/features/bio/components/booking/BioBookingCard.tsx",
      "src/features/bio/components/booking/BookingServiceStep.tsx",
      "src/features/appointments/components/BookingDateSlotStep.tsx",
      "src/features/bio/components/booking/BookingClientForm.tsx",
      "src/features/bio/components/booking/BookingConfirmationStep.tsx",
      "src/features/nfc-card/components/NfcOrderModal.tsx",
    ];

    for (const rel of files) {
      const content = fs.readFileSync(path.join(process.cwd(), rel), "utf8");
      expect(content, `${rel} still has hardcoded dir="rtl"`).not.toContain('dir="rtl"');
      expect(content, `${rel} still hardcodes "ar-SA"`).not.toContain('"ar-SA"');
      expect(
        content,
        `${rel} still has physical directional CSS`
      ).not.toMatch(/\b(text-right|text-left|pr-9|pl-3|pr-8|pr-0\.5|pl-1|right-3|left-5|left-4|sm:left-6|rounded-br-sm|rounded-bl-sm)\b/);
    }
  });
});
