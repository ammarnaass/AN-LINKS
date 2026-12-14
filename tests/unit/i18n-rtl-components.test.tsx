import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as fs from "node:fs";
import * as path from "node:path";
import { I18nProvider } from "@/shared/i18n";
import { AppInput } from "@/shared/ui";
import { BioFooter } from "@/features/bio/components/BioFooter";
import { ProfileActionBar } from "@/features/bio/components/profile/ProfileActionBar";
import { ProfileStatsBar } from "@/features/bio/components/profile/ProfileStatsBar";
import { DashboardHeader } from "@/features/links/components/DashboardHeader";
import { UserNavDropdown, UserNavMenu, LoginForm, RegisterForm } from "@/features/auth";
import AuthLayout from "@/app/(auth)/layout";
import {
  DashboardShell,
  DashboardSidebar,
  DashboardSidebarNav,
  DashboardPlanBadge,
  DashboardPlanPopover,
} from "@/features/dashboard";

vi.mock("next-auth/react", () => ({
  useSession: vi.fn(() => ({
    data: {
      user: {
        id: "u1",
        name: "Sarah",
        username: "sarah",
        email: "sarah@example.com",
        role: "ADMIN",
      },
    },
    status: "authenticated",
    update: vi.fn(),
  })),
  signIn: vi.fn(),
  signOut: vi.fn(),
  getProviders: vi.fn().mockResolvedValue({}),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

const ARABIC_RE = /[\u0600-\u06FF]/;

describe("Task 6: Complete i18n & Logical RTL/LTR Components Suite", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders AppInput with dynamic direction and logical CSS classes in EN", () => {
    const html = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <AppInput
          label="Email"
          placeholder="name@example.com"
          startAdornment={<span>@</span>}
          endAdornment={<span>!</span>}
        />
      </I18nProvider>
    );

    expect(html).not.toContain('dir="rtl"');
    expect(html).toContain('dir="ltr"');
    expect(html).toContain("ps-10");
    expect(html).toContain("pe-10");
    expect(html).toContain("start-3.5");
    expect(html).toContain("end-3.5");
    expect(html).not.toMatch(/\b(pr-10|pl-10|right-3\.5|left-3\.5)\b/);
  });

  it("renders DashboardHeader localized in EN with LanguageSwitcher and no dir=rtl", () => {
    const html = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <DashboardHeader
          displayName="Sarah"
          username="sarah"
          badgeEnabled={true}
          isPageActive={true}
          onTogglePageActive={vi.fn()}
        />
      </I18nProvider>
    );

    expect(html).not.toContain('dir="rtl"');
    expect(html).not.toMatch(ARABIC_RE);
    expect(html).toContain("Welcome, Sarah");
    expect(html).toContain("English");
    expect(html).not.toContain("bottom-0 right-0");
    expect(html).not.toContain("text-right");
  });

  it("renders BioFooter and ProfileBars localized in EN while preserving allowRemoveBranding", () => {
    const footerHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <BioFooter isPreview={false} onOpenReport={vi.fn()} allowRemoveBranding={false} />
      </I18nProvider>
    );
    expect(footerHtml).not.toContain('dir="rtl"');
    expect(footerHtml).not.toMatch(ARABIC_RE);
    expect(footerHtml).toContain("Designed with");
    expect(footerHtml).toContain("AN LINKS");

    const hiddenBrandingHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <BioFooter isPreview={false} onOpenReport={vi.fn()} allowRemoveBranding={true} />
      </I18nProvider>
    );
    expect(hiddenBrandingHtml).not.toContain("Designed with");
    expect(hiddenBrandingHtml).not.toMatch(ARABIC_RE);

    const barsHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <ProfileActionBar username="sarah" displayName="Sarah" onOpenQr={vi.fn()} />
        <ProfileStatsBar linksCount={5} socialsCount={3} />
      </I18nProvider>
    );
    expect(barsHtml).not.toMatch(ARABIC_RE);
    expect(barsHtml).toContain('aria-label="Show QR Code"');
    expect(barsHtml).toContain('aria-label="Share Page"');
  });

  it("renders AuthLayout with LanguageSwitcher, dynamic dir, and localized LoginForm & RegisterForm in EN", () => {
    const layoutHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <AuthLayout>
          <LoginForm />
        </AuthLayout>
      </I18nProvider>
    );
    expect(layoutHtml).not.toContain('dir="rtl"');
    expect(layoutHtml).toContain('dir="ltr"');
    expect(layoutHtml).toContain("English");
    expect(layoutHtml).not.toMatch(ARABIC_RE);

    const regHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <RegisterForm />
      </I18nProvider>
    );
    expect(regHtml).not.toContain('dir="rtl"');
    expect(regHtml).not.toMatch(ARABIC_RE);
    expect(regHtml).toContain("Create Account");
  });

  it("renders UserNavDropdown, DashboardPlanBadge, DashboardShell, and DashboardSidebarNav cleanly in EN and FR", () => {
    for (const locale of ["en", "fr"] as const) {
      const shellHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <DashboardShell>
            <UserNavMenu
              user={{ name: "Sarah", username: "sarah", email: "sarah@example.com" }}
              isAdmin={true}
              onClose={vi.fn()}
            />
            <DashboardPlanPopover
              planData={{
                planName: "Pro",
                planSlug: "pro",
                isSubscribed: true,
                billingCycle: "MONTHLY",
                badgeAr: "PRO",
                currentPeriodEnd: "2026-12-31T00:00:00.000Z",
                amountPaid: 49,
                currency: "SAR",
                quotas: { linksUsed: 4, linksMax: 50, customDomain: true, removeBranding: true },
              }}
              onClose={vi.fn()}
            />
          </DashboardShell>
        </I18nProvider>
      );

      expect(shellHtml).not.toContain('dir="rtl"');
      expect(shellHtml).not.toMatch(ARABIC_RE);
      expect(shellHtml).not.toMatch(/\b(text-right|border-l|border-r|pr-0\.5|mr-0\.5|rtl:left-0|ltr:right-0)\b/);
    }

    const navHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <DashboardSidebarNav currentPath="/dashboard" isCollapsedView={false} isAdmin={true} username="sarah" />
      </I18nProvider>
    );
    expect(navHtml).not.toMatch(ARABIC_RE);

    const badgeHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <DashboardPlanBadge />
      </I18nProvider>
    );
    expect(badgeHtml).not.toContain('dir="rtl"');
    expect(badgeHtml).not.toMatch(ARABIC_RE);

    const userDropdownHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <UserNavDropdown />
      </I18nProvider>
    );
    expect(userDropdownHtml).not.toContain('dir="rtl"');
    expect(userDropdownHtml).not.toMatch(ARABIC_RE);

    const sidebarHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <DashboardSidebar currentPath="/dashboard" isOpenMobile={true} />
      </I18nProvider>
    );
    expect(sidebarHtml).not.toContain('dir="rtl"');
    expect(sidebarHtml).not.toMatch(ARABIC_RE);
    expect(sidebarHtml).toContain("border-e");
  });

  it("removes hardcoded dir=rtl and physical directional CSS from all Task 6 target source files", () => {
    const files = [
      "src/shared/ui/AppInput.tsx",
      "src/features/auth/components/UserNavDropdown.tsx",
      "src/features/auth/components/UserNavMenu.tsx",
      "src/features/dashboard/components/DashboardPlanBadge.tsx",
      "src/features/dashboard/components/DashboardPlanPopover.tsx",
      "src/features/bio/components/BioFooter.tsx",
      "src/features/bio/components/profile/ProfileActionBar.tsx",
      "src/features/bio/components/profile/ProfileStatsBar.tsx",
      "src/features/links/components/DashboardHeader.tsx",
      "src/app/(auth)/layout.tsx",
      "src/features/auth/components/LoginForm.tsx",
      "src/features/auth/components/LoginFormHeader.tsx",
      "src/features/auth/components/LoginCredentialsFields.tsx",
      "src/features/auth/components/GoogleAuthButton.tsx",
      "src/features/auth/components/AuthSideBanner.tsx",
      "src/features/auth/components/RegisterForm.tsx",
      "src/features/dashboard/components/DashboardShell.tsx",
      "src/features/dashboard/components/DashboardSidebar.tsx",
      "src/features/dashboard/components/DashboardSidebarNav.tsx",
    ];

    for (const rel of files) {
      const content = fs.readFileSync(path.join(process.cwd(), rel), "utf8");
      expect(content, `${rel} still has hardcoded dir="rtl"`).not.toContain('dir="rtl"');
      expect(
        content,
        `${rel} still has physical directional classes`
      ).not.toMatch(/\b(text-right|text-left|pr-10|pl-10|pr-4|pl-4|pr-0\.5|mr-0\.5|right-3\.5|left-3\.5|-right-1|border-l|border-r)\b/);
    }
  });
});
