import { describe, it, expect, vi } from "vitest";
import React from "react";
import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => "/dashboard/settings",
  useSearchParams: () => new URLSearchParams("tab=profile"),
}));
vi.mock("@/features/auth", () => ({
  useCurrentUser: () => ({ isAuthenticated: true, isLoading: false, user: { id: "u1" } }),
  UserNavDropdown: () => <div data-testid="user-nav" />,
}));
vi.mock("@/features/settings", () => ({
  SettingsHeader: () => <div>SettingsHeader</div>,
  SettingsTabsNav: () => <div>SettingsTabsNav</div>,
  ProfileTab: () => <div>ProfileTab</div>,
  SubscriptionTab: () => <div>SubscriptionTab</div>,
  PayoutsTab: () => <div>PayoutsTab</div>,
  AiAndWebhooksTab: () => <div>AiAndWebhooksTab</div>,
  SecurityTab: () => <div>SecurityTab</div>,
  DangerZoneTab: () => <div>DangerZoneTab</div>,
}));

import { I18nProvider } from "@/shared/i18n";
import { LinkButton } from "@/features/bio/components/LinkButton";
import { BentoLinkCard } from "@/features/bio/components/BentoLinkCard";
import { LanguageSwitcher } from "@/shared/ui/i18n/LanguageSwitcher";
import { CheckoutPageClient } from "@/features/subscriptions/components/CheckoutPageClient";
import { BioAiAgentWidget } from "@/features/bio/components/BioAiAgentWidget";
import { BioStoreCategoryTabs } from "@/features/bio/components/BioStoreCategoryTabs";
import { BookingClientForm } from "@/features/bio/components/booking/BookingClientForm";
import { MediaKitInquiryForm } from "@/features/bio/components/MediaKitInquiryForm";
import { NewsletterBioCardCustomizer } from "@/features/newsletter/components/NewsletterBioCardCustomizer";
import { ThemePresetsGrid } from "@/features/appearance/components/ThemePresetsGrid";
import SettingsPage from "@/app/(dashboard)/dashboard/settings/page";
import { AddLinkForm } from "@/features/links/components/AddLinkForm";
import { LinkScheduleAndLockPanel } from "@/features/links/components/LinkScheduleAndLockPanel";
import { ReportModal } from "@/features/bio/components/ReportModal";

const sampleLink = {
  id: "lnk_1",
  title: "My Custom Link",
  url: "https://example.com",
  type: "LINK",
  isActive: true,
  position: 0,
  customBgColor: "#f8fafc",
  customTextColor: "#0f172a",
};

describe("Audit v6 Task 4: Link Contrast, Checkout Switcher, Accent Contrast & A11y", () => {
  it("inherits custom text colors instead of forcing text-on-surface on LinkButton and BentoLinkCard titles", () => {
    const btnHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <LinkButton link={sampleLink} isPreview />
      </I18nProvider>
    );
    expect(btnHtml).toContain("text-inherit");
    expect(btnHtml).not.toContain('text-on-surface group-hover:text-primary');

    const bentoHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <BentoLinkCard link={sampleLink} isPreview />
      </I18nProvider>
    );
    expect(bentoHtml).toContain("text-inherit");
    expect(bentoHtml).not.toContain('text-on-surface group-hover:text-primary');
  });

  it("supports bottom placement on LanguageSwitcher minimal variant and passes placement=bottom in CheckoutPageClient", () => {
    const switcherSrc = fs.readFileSync(
      path.join(process.cwd(), "src/shared/ui/i18n/LanguageSwitcher.tsx"),
      "utf8"
    );
    expect(switcherSrc).toContain('placement?: "top" | "bottom"');
    expect(switcherSrc).toContain("top-full mt-1.5");

    const checkoutSrc = fs.readFileSync(
      path.join(process.cwd(), "src/features/subscriptions/components/CheckoutPageClient.tsx"),
      "utf8"
    );
    expect(checkoutSrc).toContain('placement="bottom"');

    // Sanity check element props render cleanly
    const el = <LanguageSwitcher variant="minimal" placement="bottom" />;
    expect((el.props as { placement?: string }).placement).toBe("bottom");
    const chkHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <CheckoutPageClient />
      </I18nProvider>
    );
    expect(chkHtml).toContain("<header");
  });

  it("applies luminance-aware accent contrast across BioAiAgentWidget, StoreTabs, BookingClientForm, MediaKit, NewsletterCustomizer, and ThemePresetsGrid", () => {
    const widgetHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <BioAiAgentWidget username="ammar" displayName="Ammar" accentColor="#4edea3" />
      </I18nProvider>
    );
    expect(widgetHtml).toContain("text-slate-950");

    const widgetSrc = fs.readFileSync(
      path.join(process.cwd(), "src/features/bio/components/BioAiAgentWidget.tsx"),
      "utf8"
    );
    expect(widgetSrc).toMatch(/useEffect\([\s\S]*bio\.aiWelcome/);

    const tabsHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <BioStoreCategoryTabs
          activeCategory="ALL"
          onCategoryChange={() => {}}
          searchQuery=""
          onSearchChange={() => {}}
          showSearch={false}
          availableTypes={new Set(["ALL", "DIGITAL", "COURSE"])}
          displayCurrency="SAR"
          onCurrencyChange={() => {}}
          accentColor="#1e1b4b"
        />
      </I18nProvider>
    );
    expect(tabsHtml).toContain("text-white");

    const bookingHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <BookingClientForm
          service={{
            id: "s1",
            title: "Consult",
            price: 100,
            currency: "SAR",
            durationMinutes: 30,
            meetingType: "ONLINE",
            isActive: true,
          }}
          slot={{
            slotDate: "2027-01-10",
            startTime: "10:00",
            endTime: "10:30",
            startDateTime: new Date("2027-01-10T10:00:00.000Z"),
            endDateTime: new Date("2027-01-10T10:30:00.000Z"),
            isAvailable: true,
          }}
          creatorTimezone="UTC"
          gateways={[{ code: "mada", nameAr: "مدى", nameEn: "Mada", category: "CARD", supportedCurrencies: ["SAR"], isTestMode: true }]}
          onBack={() => {}}
          onSubmit={async () => {}}
          isSubmitting={false}
          accentColor="#1e1b4b"
        />
      </I18nProvider>
    );
    expect(bookingHtml).toContain("text-white");

    const mediaKitHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <MediaKitInquiryForm username="ammar" accentColor="#1e1b4b" />
      </I18nProvider>
    );
    expect(mediaKitHtml).toContain("text-white");

    const customizerHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <NewsletterBioCardCustomizer
          settings={{
            newsletterEnabled: true,
            newsletterTitle: "",
            newsletterSubtitle: "",
            newsletterButtonText: "",
            displayName: "Ammar",
            accentColor: "#4edea3",
          }}
          onChange={() => {}}
          onSave={() => {}}
          isSaving={false}
        />
      </I18nProvider>
    );
    expect(customizerHtml).toContain("text-slate-950");

    const presetsHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <ThemePresetsGrid selectedThemeKey="layanDark" onSelectTheme={() => {}} />
      </I18nProvider>
    );
    expect(presetsHtml).toContain("text-slate-950");
  });

  it("removes nested main landmark in SettingsPage and labels AddLinkForm, Schedule, and ReportModal controls", () => {
    const settingsHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <SettingsPage />
      </I18nProvider>
    );
    expect(settingsHtml).not.toContain("<main");

    const addHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <AddLinkForm onAdd={() => {}} onCancel={() => {}} existingCount={0} />
      </I18nProvider>
    );
    expect(addHtml).toContain("<label for=");

    const schedHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <LinkScheduleAndLockPanel
          link={{ id: "l1", title: "T", url: "https://a.com", type: "LINK", isActive: true, position: 0 }}
          onUpdate={() => {}}
        />
      </I18nProvider>
    );
    expect(schedHtml).toContain("<label for=");

    const reportHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <ReportModal username="ammar" isOpen onClose={() => {}} />
      </I18nProvider>
    );
    expect(reportHtml).toContain("<label for=");
  });
});
