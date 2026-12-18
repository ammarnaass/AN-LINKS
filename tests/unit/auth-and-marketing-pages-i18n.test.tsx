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

function renderIn(locale: "en" | "fr", node: React.ReactNode) {
  return renderToStaticMarkup(
    <I18nProvider initialLocale={locale}>{node}</I18nProvider>
  );
}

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
      assertLtrNoArabic(renderIn(locale, <ForgotPasswordPage />), `/forgot-password (${locale})`);
    }
  });

  it("localizes /reset-password (both invalid-token and valid-token states) in EN and FR with dir=ltr and zero Arabic", () => {
    for (const locale of ["en", "fr"] as const) {
      mockSearchParams = new URLSearchParams();
      assertLtrNoArabic(renderIn(locale, <ResetPasswordPage />), `/reset-password invalid (${locale})`);

      mockSearchParams = new URLSearchParams("token=reset_tok_123");
      assertLtrNoArabic(renderIn(locale, <ResetPasswordPage />), `/reset-password form (${locale})`);
    }
  });

  it("localizes /verify-email (both idle and verifying-token states) in EN and FR with dir=ltr and zero Arabic", () => {
    for (const locale of ["en", "fr"] as const) {
      mockSearchParams = new URLSearchParams();
      assertLtrNoArabic(renderIn(locale, <VerifyEmailPage />), `/verify-email idle (${locale})`);

      mockSearchParams = new URLSearchParams("token=verify_tok_123");
      assertLtrNoArabic(renderIn(locale, <VerifyEmailPage />), `/verify-email verifying (${locale})`);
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
      assertLtrNoArabic(renderIn(locale, <RegisterForm />), `RegisterForm (${locale})`);
    }
  });

  it("localizes /privacy, /terms, and /security in EN and FR with dir=ltr, LanguageSwitcher, and zero Arabic", () => {
    for (const locale of ["en", "fr"] as const) {
      const privacyHtml = renderIn(locale, <PrivacyPage />);
      assertLtrNoArabic(privacyHtml, `/privacy (${locale})`);
      expect(privacyHtml).toContain(locale === "en" ? "English" : "Français");
      assertLtrNoArabic(renderIn(locale, <TermsPage />), `/terms (${locale})`);
      assertLtrNoArabic(renderIn(locale, <SecurityPage />), `/security (${locale})`);
    }
  });

  it("localizes /features, FeaturesHero, FeaturesDetailGrid, PhoneMockup, and FeaturesSection in EN and FR", () => {
    for (const locale of ["en", "fr"] as const) {
      assertLtrNoArabic(renderIn(locale, <FeaturesPage />), `/features (${locale})`);
      const components = [FeaturesHero, FeaturesDetailGrid, PhoneMockup, FeaturesSection];
      for (const Component of components) {
        expect(renderIn(locale, <Component />)).not.toMatch(ARABIC_RE);
      }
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
