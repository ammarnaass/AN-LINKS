import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as fs from "node:fs";
import * as path from "node:path";
import { I18nProvider, ar, en, fr } from "@/shared/i18n";
import DashboardError from "@/app/(dashboard)/dashboard/error";
import DashboardLoading from "@/app/(dashboard)/dashboard/loading";
import { DashboardSummaryStrip } from "@/features/dashboard/components/DashboardSummaryStrip";
import { LinkHealthBanner } from "@/features/links/components/LinkHealthBanner";
import { AnalyticsKpiCards } from "@/features/analytics/components/AnalyticsKpiCards";
import { RevenueFunnelCard } from "@/features/analytics/components/RevenueFunnelCard";
import { TopLinksTable } from "@/features/analytics/components/TopLinksTable";
import { SettingsHeader } from "@/features/settings/components/SettingsHeader";
import { SettingsTabsNav } from "@/features/settings/components/SettingsTabsNav";
import { PayoutWithdrawModal } from "@/features/settings/components/payouts/PayoutWithdrawModal";
import { TwoFactorModal } from "@/features/settings/components/security/TwoFactorModal";
import { TaxSettingsCard } from "@/features/settings/components/profile/TaxSettingsCard";
import { CreatorCouponsCard } from "@/features/settings/components/profile/CreatorCouponsCard";
import { SocialAutoDmCard } from "@/features/social-commerce/components/SocialAutoDmCard";
import { AudienceCrmStudio } from "@/features/crm/components/AudienceCrmStudio";
import { CrmSummaryGrid } from "@/features/crm/components/CrmSummaryGrid";
import { StoreAndOrdersStudio } from "@/features/orders/components/StoreAndOrdersStudio";
import { OrderReceiptModal } from "@/features/orders/components/OrderReceiptModal";
import { CourseCurriculumEditor } from "@/features/courses/components/CourseCurriculumEditor";
import { NewsletterStatsCards } from "@/features/newsletter/components/NewsletterStatsCards";
import { EmailDripCard } from "@/features/newsletter/components/EmailDripCard";
import { AppointmentsStatsCards } from "@/features/appointments/components/AppointmentsStatsCards";
import { CancelBookingModal } from "@/features/appointments/components/CancelBookingModal";
import { NotificationToast } from "@/features/notifications/components/NotificationToast";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/dashboard",
}));

vi.mock("next-auth/react", () => ({
  useSession: () => ({
    data: { user: { id: "u1", name: "Creator", username: "creator", role: "USER" } },
    status: "authenticated",
  }),
  signIn: vi.fn(),
  signOut: vi.fn(),
}));

const ARABIC_RE = /[\u0600-\u06FF]/;

function walkTsFiles(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "server") continue;
      walkTsFiles(full, out);
    } else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) {
      out.push(full);
    }
  }
  return out;
}

describe("Task 4B: Creator Dashboard & Feature UIs i18n/RTL, Non-Blocking Modals & Line-Cap Gate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("maintains 100% dictionary key parity across ar, en, and fr", () => {
    function getKeys(obj: Record<string, unknown>, prefix = ""): string[] {
      return Object.entries(obj).flatMap(([k, v]) => {
        const key = prefix ? `${prefix}.${k}` : k;
        return typeof v === "object" && v !== null
          ? getKeys(v as Record<string, unknown>, key)
          : [key];
      });
    }
    const arKeys = getKeys(ar).sort();
    expect(getKeys(en).sort()).toEqual(arKeys);
    expect(getKeys(fr).sort()).toEqual(arKeys);
  });

  it("localizes Dashboard summary, error, loading, links, and analytics cleanly in EN and FR without dir=rtl or Arabic leakage", () => {
    for (const locale of ["en", "fr"] as const) {
      const summaryHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <DashboardSummaryStrip />
        </I18nProvider>
      );
      expect(summaryHtml).not.toMatch(ARABIC_RE);
      expect(summaryHtml).not.toContain('dir="rtl"');

      const errorHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <DashboardError error={new Error("boom")} reset={vi.fn()} />
        </I18nProvider>
      );
      expect(errorHtml).toContain('dir="ltr"');
      expect(errorHtml).not.toContain('dir="rtl"');
      expect(errorHtml).not.toMatch(ARABIC_RE);

      const loadingHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <DashboardLoading />
        </I18nProvider>
      );
      expect(loadingHtml).toContain('dir="ltr"');
      expect(loadingHtml).not.toContain('dir="rtl"');

      const bannerHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <LinkHealthBanner onToggleAdd={vi.fn()} isAdding={false} activeCount={3} totalCount={5} totalClicks={120} pinnedCount={1} />
        </I18nProvider>
      );
      expect(bannerHtml).not.toMatch(ARABIC_RE);

      const kpiHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <AnalyticsKpiCards totalViews={1000} totalClicks={250} ctr={25} topLinkTitle="Store" />
        </I18nProvider>
      );
      expect(kpiHtml).not.toMatch(ARABIC_RE);
      expect(kpiHtml).not.toContain("mr-1");

      const funnelHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <RevenueFunnelCard funnel={{ totalViews: 100, totalClicks: 40, paidOrdersCount: 5, grossRevenue: 500, currency: "SAR" }} />
        </I18nProvider>
      );
      expect(funnelHtml).toContain('dir="ltr"');
      expect(funnelHtml).not.toContain('dir="rtl"');
      expect(funnelHtml).not.toMatch(ARABIC_RE);

      const topLinksHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <TopLinksTable
            topLinks={[
              {
                id: "l1",
                rank: 1,
                title: "My Shop",
                badge: "Custom",
                badgeColor: "bg-primary/10 text-primary",
                icon: "link",
                iconColor: "bg-primary/15 text-primary",
                url: "https://example.com",
                clicks: 42,
                ctr: "10%",
                barWidth: "50%",
                barColor: "bg-primary",
                clickShare: "50%",
                tag: "Top",
                tagColor: "text-primary",
              },
            ]}
          />
        </I18nProvider>
      );
      expect(topLinksHtml).not.toMatch(ARABIC_RE);
      expect(topLinksHtml).not.toContain("text-left");
    }
  });

  it("localizes Settings tabs, header, modals (with dialog a11y), and SocialAutoDmCard in EN and FR", () => {
    for (const locale of ["en", "fr"] as const) {
      const headerHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <SettingsHeader />
        </I18nProvider>
      );
      expect(headerHtml).not.toMatch(ARABIC_RE);
      expect(headerHtml).not.toContain("-left-24");
      expect(headerHtml).not.toContain("-right-24");

      const navHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <SettingsTabsNav activeTab="profile" onChange={vi.fn()} />
        </I18nProvider>
      );
      expect(navHtml).not.toMatch(ARABIC_RE);

      const withdrawHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <PayoutWithdrawModal
            isOpen={true}
            onClose={vi.fn()}
            profile={{ bankName: "Al Rajhi", beneficiaryName: "Creator", iban: "SA0000000000000000000000" } as any}
            balance={{ availableBalance: 200, minWithdrawal: 50, currency: "SAR" } as any}
            onConfirm={vi.fn()}
          />
        </I18nProvider>
      );
      expect(withdrawHtml).toContain('role="dialog"');
      expect(withdrawHtml).toContain('aria-modal="true"');
      expect(withdrawHtml).toContain('aria-labelledby=');
      expect(withdrawHtml).toContain('dir="ltr"');
      expect(withdrawHtml).not.toMatch(ARABIC_RE);

      const twoFaHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <TwoFactorModal
            isOpen={true}
            onClose={vi.fn()}
            qrCodeDataUrl="data:image/png;base64,abc"
            secret="JBSWY3DPEHPK3PXP"
            backupCodes={["1111-2222"]}
            onConfirm={vi.fn()}
          />
        </I18nProvider>
      );
      expect(twoFaHtml).toContain('role="dialog"');
      expect(twoFaHtml).toContain('aria-modal="true"');
      expect(twoFaHtml).toContain('dir="ltr"');
      expect(twoFaHtml).not.toContain("text-right");
      expect(twoFaHtml).not.toMatch(ARABIC_RE);

      const taxHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <TaxSettingsCard />
        </I18nProvider>
      );
      expect(taxHtml).toContain('dir="ltr"');
      expect(taxHtml).not.toMatch(ARABIC_RE);

      const couponsHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <CreatorCouponsCard />
        </I18nProvider>
      );
      expect(couponsHtml).toContain('dir="ltr"');
      expect(couponsHtml).not.toMatch(ARABIC_RE);

      const autoDmHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <SocialAutoDmCard />
        </I18nProvider>
      );
      expect(autoDmHtml).toContain('dir="ltr"');
      expect(autoDmHtml).not.toMatch(ARABIC_RE);
    }
  });

  it("localizes CRM, Store/Orders, Courses, Newsletter, Appointments, and NotificationToast in EN and FR with modal a11y", () => {
    for (const locale of ["en", "fr"] as const) {
      const crmHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <AudienceCrmStudio />
        </I18nProvider>
      );
      expect(crmHtml).toContain('dir="ltr"');
      expect(crmHtml).not.toMatch(ARABIC_RE);

      const crmGridHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <CrmSummaryGrid summary={{ totalCustomers: 12, vipCount: 3, totalLtv: 450, repeatBuyers: 4 }} />
        </I18nProvider>
      );
      expect(crmGridHtml).not.toMatch(ARABIC_RE);

      const storeHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <StoreAndOrdersStudio />
        </I18nProvider>
      );
      expect(storeHtml).toContain('dir="ltr"');
      expect(storeHtml).not.toMatch(ARABIC_RE);

      const receiptHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <OrderReceiptModal orderId="ord-1" onClose={vi.fn()} />
        </I18nProvider>
      );
      expect(receiptHtml).toContain('role="dialog"');
      expect(receiptHtml).toContain('aria-modal="true"');
      expect(receiptHtml).toContain('aria-labelledby=');
      expect(receiptHtml).toContain('dir="ltr"');
      expect(receiptHtml).not.toMatch(ARABIC_RE);

      const courseEditorHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <CourseCurriculumEditor productId="course-1" productTitle="Course A" onClose={vi.fn()} />
        </I18nProvider>
      );
      expect(courseEditorHtml).toContain('role="dialog"');
      expect(courseEditorHtml).toContain('aria-modal="true"');
      expect(courseEditorHtml).toContain('aria-labelledby=');
      expect(courseEditorHtml).toContain('dir="ltr"');
      expect(courseEditorHtml).not.toMatch(ARABIC_RE);

      const newsStatsHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <NewsletterStatsCards stats={{ total: 20, active: 18, unsubscribed: 2, thisMonth: 5 }} />
        </I18nProvider>
      );
      expect(newsStatsHtml).not.toMatch(ARABIC_RE);

      const dripHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <EmailDripCard />
        </I18nProvider>
      );
      expect(dripHtml).toContain('dir="ltr"');
      expect(dripHtml).not.toMatch(ARABIC_RE);

      const apptStatsHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <AppointmentsStatsCards stats={{ totalBookings: 6, upcomingConfirmed: 2, completedBookings: 4, totalRevenue: 300, netRevenue: 280, currency: "SAR" }} />
        </I18nProvider>
      );
      expect(apptStatsHtml).not.toMatch(ARABIC_RE);

      const cancelModalHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <CancelBookingModal clientName="Alice" onCancel={vi.fn()} onConfirm={vi.fn()} />
        </I18nProvider>
      );
      expect(cancelModalHtml).toContain('role="dialog"');
      expect(cancelModalHtml).toContain('aria-modal="true"');
      expect(cancelModalHtml).toContain('aria-labelledby=');
      expect(cancelModalHtml).toContain('dir="ltr"');
      expect(cancelModalHtml).not.toMatch(ARABIC_RE);

      const toastHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <NotificationToast
            notification={{
              id: "n1",
              title: "System Update",
              message: "New tools available",
              type: "ANNOUNCEMENT",
              position: "BOTTOM_END",
              autoDismissSeconds: 5,
            } as any}
            onDismiss={vi.fn()}
            onActionClick={vi.fn()}
          />
        </I18nProvider>
      );
      expect(toastHtml).toContain('dir="ltr"');
      expect(toastHtml).not.toMatch(ARABIC_RE);
    }
  });

  it("removes all hardcoded dir=rtl, ar-SA, native confirm/prompt/alert, and physical directional CSS from dashboard feature files", () => {
    const roots = [
      path.join(process.cwd(), "src/app/(dashboard)"),
      path.join(process.cwd(), "src/features/dashboard/components"),
      path.join(process.cwd(), "src/features/links/components"),
      path.join(process.cwd(), "src/features/appearance/components"),
      path.join(process.cwd(), "src/features/analytics/components"),
      path.join(process.cwd(), "src/features/settings/components"),
      path.join(process.cwd(), "src/features/settings/hooks"),
      path.join(process.cwd(), "src/features/crm/components"),
      path.join(process.cwd(), "src/features/affiliate/components"),
      path.join(process.cwd(), "src/features/nfc-card/components"),
      path.join(process.cwd(), "src/features/orders/components"),
      path.join(process.cwd(), "src/features/courses/components"),
      path.join(process.cwd(), "src/features/newsletter/components"),
      path.join(process.cwd(), "src/features/appointments/components"),
      path.join(process.cwd(), "src/features/notifications/components"),
      path.join(process.cwd(), "src/features/social-commerce/components"),
    ];
    const files = roots.flatMap((r) => walkTsFiles(r));
    expect(files.length).toBeGreaterThan(50);

    for (const file of files) {
      const rel = path.relative(process.cwd(), file);
      const src = fs.readFileSync(file, "utf8");
      const lines = src.split("\n").length;
      expect(lines, `${rel} exceeds 250 lines (${lines})`).toBeLessThanOrEqual(250);
      expect(src, `${rel} still contains dir="rtl"`).not.toContain('dir="rtl"');
      expect(src, `${rel} still contains hardcoded "ar-SA"`).not.toContain('"ar-SA"');
      expect(src, `${rel} still contains native confirm/prompt/alert`).not.toMatch(
        /\b(window\.confirm|window\.prompt|window\.alert|confirm\(|prompt\(|alert\()/
      );
      expect(src, `${rel} still contains physical directional CSS`).not.toMatch(
        /(?<![:\w-])(text-right|text-left|border-l\b|border-r\b|pl-\d|pr-\d|ml-\d|mr-\d|right-\d|-right-\d|left-\d|-left-\d|rounded-l-|rounded-r-)/
      );
    }
  });
});
