import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import fs from "node:fs";
import path from "node:path";
import { I18nProvider } from "@/shared/i18n";
import ForgotPasswordPage from "@/app/(auth)/forgot-password/page";
import ResetPasswordPage from "@/app/(auth)/reset-password/page";
import VerifyEmailPage from "@/app/(auth)/verify-email/page";
import PrivacyPage from "@/app/privacy/page";
import TermsPage from "@/app/terms/page";
import SecurityPage from "@/app/security/page";
import FeaturesPage from "@/app/features/page";
import {
  FeaturesHero,
  FeaturesDetailGrid,
  AlternativeComparison,
  PhoneMockup,
  FeaturesSection,
} from "@/features/landing";
import {
  validateUsernameFormat,
  validateRegistrationInput,
} from "@/features/auth/validators/auth.validator";
import { RegisterForm } from "@/features/auth";

let mockSearchParams = new URLSearchParams();

vi.mock("next-auth/react", () => ({
  useSession: vi.fn(() => ({
    data: null,
    status: "unauthenticated",
    update: vi.fn(),
  })),
  signIn: vi.fn(),
  signOut: vi.fn(),
  getProviders: vi.fn().mockResolvedValue({}),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/features",
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => mockSearchParams,
}));

const ARABIC_RE = /[\u0600-\u06FF]/;

function assertLtrNoArabic(html: string, label: string) {
  expect(html, `${label} should not force dir="rtl"`).not.toContain('dir="rtl"');
  expect(html, `${label} should set dir="ltr"`).toContain('dir="ltr"');
  expect(html, `${label} should contain zero Arabic characters`).not.toMatch(ARABIC_RE);
}

describe("Task 2: Secondary Auth, Legal Docs & /features Multilingual (AR/EN/FR) + Logical CSS", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchParams = new URLSearchParams();
  });

  it("localizes /forgot-password in EN and FR with dir=ltr and zero Arabic", () => {
    for (const locale of ["en", "fr"] as const) {
      const html = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <ForgotPasswordPage />
        </I18nProvider>
      );
      assertLtrNoArabic(html, `/forgot-password (${locale})`);
    }
  });

  it("localizes /reset-password (both invalid-token and valid-token states) in EN and FR with dir=ltr and zero Arabic", () => {
    for (const locale of ["en", "fr"] as const) {
      mockSearchParams = new URLSearchParams();
      const invalidHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <ResetPasswordPage />
        </I18nProvider>
      );
      assertLtrNoArabic(invalidHtml, `/reset-password invalid (${locale})`);

      mockSearchParams = new URLSearchParams("token=reset_tok_123");
      const validHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <ResetPasswordPage />
        </I18nProvider>
      );
      assertLtrNoArabic(validHtml, `/reset-password form (${locale})`);
    }
  });

  it("localizes /verify-email (both idle and verifying-token states) in EN and FR with dir=ltr and zero Arabic", () => {
    for (const locale of ["en", "fr"] as const) {
      mockSearchParams = new URLSearchParams();
      const idleHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <VerifyEmailPage />
        </I18nProvider>
      );
      assertLtrNoArabic(idleHtml, `/verify-email idle (${locale})`);

      mockSearchParams = new URLSearchParams("token=verify_tok_123");
      const verifyingHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <VerifyEmailPage />
        </I18nProvider>
      );
      assertLtrNoArabic(verifyingHtml, `/verify-email verifying (${locale})`);
    }
  });

  it("localizes validateUsernameFormat and validateRegistrationInput for en/fr while preserving ar default", () => {
    // Default AR preserved for API callers
    expect(validateUsernameFormat("ab")).toMatch(ARABIC_RE);
    const arReg = validateRegistrationInput({
      email: "bad",
      password: "123",
      username: "ab",
      displayName: "",
    });
    expect(arReg.valid).toBe(false);
    expect(arReg.errors.length).toBeGreaterThanOrEqual(4);
    expect(arReg.errors.every((e) => ARABIC_RE.test(e))).toBe(true);

    // EN validation (both string locale and options object)
    const enShortA = validateUsernameFormat("ab", "en");
    const enShortB = validateUsernameFormat("ab", { required: true, locale: "en" });
    expect(enShortA).toBeTruthy();
    expect(enShortA).toEqual(enShortB);
    expect(enShortA!).not.toMatch(ARABIC_RE);

    const enReg = validateRegistrationInput(
      { email: "bad", password: "123", username: "admin", displayName: "" },
      "en"
    );
    expect(enReg.valid).toBe(false);
    expect(enReg.errors.length).toBeGreaterThanOrEqual(4);
    for (const err of enReg.errors) {
      expect(err).not.toMatch(ARABIC_RE);
    }

    // FR validation
    const frShortA = validateUsernameFormat("ab", "fr");
    const frShortB = validateUsernameFormat("ab", { required: true, locale: "fr" });
    expect(frShortA).toBeTruthy();
    expect(frShortA).toEqual(frShortB);
    expect(frShortA!).not.toMatch(ARABIC_RE);

    const frReg = validateRegistrationInput(
      { email: "bad", password: "123", username: "invalid user!", displayName: "" },
      "fr"
    );
    expect(frReg.valid).toBe(false);
    expect(frReg.errors.length).toBeGreaterThanOrEqual(4);
    for (const err of frReg.errors) {
      expect(err).not.toMatch(ARABIC_RE);
    }

    // RegisterForm with invalid pre-filled query username renders localized error without Arabic
    mockSearchParams = new URLSearchParams("username=ab");
    for (const locale of ["en", "fr"] as const) {
      const regHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <RegisterForm />
        </I18nProvider>
      );
      assertLtrNoArabic(regHtml, `RegisterForm (${locale})`);
    }
  });

  it("localizes /privacy, /terms, and /security in EN and FR with dir=ltr, LanguageSwitcher, and zero Arabic", () => {
    for (const locale of ["en", "fr"] as const) {
      const privacyHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <PrivacyPage />
        </I18nProvider>
      );
      assertLtrNoArabic(privacyHtml, `/privacy (${locale})`);
      expect(privacyHtml).toContain(locale === "en" ? "English" : "Français");

      const termsHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <TermsPage />
        </I18nProvider>
      );
      assertLtrNoArabic(termsHtml, `/terms (${locale})`);

      const securityHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <SecurityPage />
        </I18nProvider>
      );
      assertLtrNoArabic(securityHtml, `/security (${locale})`);
    }
  });

  it("localizes /features, FeaturesHero, FeaturesDetailGrid, AlternativeComparison, PhoneMockup, and FeaturesSection in EN and FR", () => {
    for (const locale of ["en", "fr"] as const) {
      const featuresPageHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <FeaturesPage />
        </I18nProvider>
      );
      assertLtrNoArabic(featuresPageHtml, `/features (${locale})`);

      const heroHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <FeaturesHero />
        </I18nProvider>
      );
      expect(heroHtml).not.toMatch(ARABIC_RE);

      const gridHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <FeaturesDetailGrid />
        </I18nProvider>
      );
      expect(gridHtml).not.toMatch(ARABIC_RE);

      const comparisonHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <AlternativeComparison />
        </I18nProvider>
      );
      expect(comparisonHtml).not.toMatch(ARABIC_RE);

      const mockupHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <PhoneMockup />
        </I18nProvider>
      );
      expect(mockupHtml).not.toMatch(ARABIC_RE);

      const sectionHtml = renderToStaticMarkup(
        <I18nProvider initialLocale={locale}>
          <FeaturesSection />
        </I18nProvider>
      );
      expect(sectionHtml).not.toMatch(ARABIC_RE);
    }
  });

  it("removes hardcoded dir=rtl and physical directional Tailwind classes from all Task 2 target source files", () => {
    const files = [
      "src/app/(auth)/forgot-password/page.tsx",
      "src/app/(auth)/reset-password/page.tsx",
      "src/app/(auth)/verify-email/page.tsx",
      "src/app/privacy/page.tsx",
      "src/app/terms/page.tsx",
      "src/app/security/page.tsx",
      "src/app/features/page.tsx",
      "src/features/landing/components/FeaturesPageClient.tsx",
      "src/features/landing/components/LegalPageShell.tsx",
      "src/features/landing/components/PrivacyPageClient.tsx",
      "src/features/landing/components/TermsPageClient.tsx",
      "src/features/landing/components/SecurityPageClient.tsx",
      "src/features/landing/components/FeaturesHero.tsx",
      "src/features/landing/components/FeaturesDetailGrid.tsx",
      "src/features/landing/components/AlternativeComparison.tsx",
      "src/features/landing/components/PhoneMockup.tsx",
      "src/features/landing/components/FeaturesSection.tsx",
    ];

    for (const rel of files) {
      const content = fs.readFileSync(path.join(process.cwd(), rel), "utf8");
      expect(content, `${rel} still has hardcoded dir="rtl"`).not.toContain('dir="rtl"');
      expect(content, `${rel} still has physical directional classes`).not.toMatch(
        /(?<![-\w])(pr-|pl-|ml-|mr-|left-|right-|-left-|-right-|text-right|text-left)/
      );
    }
  });
});
