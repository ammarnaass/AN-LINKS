import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";

const { mockPrisma, mockCookies, mockHeaders, mockSession } = vi.hoisted(() => ({
  mockPrisma: {
    user: { findUnique: vi.fn(), create: vi.fn() },
    profile: { findUnique: vi.fn() },
    userSubscription: { findFirst: vi.fn() },
    dailyProfileStat: { findMany: vi.fn() },
    link: { findMany: vi.fn() },
    currencyConfig: { findMany: vi.fn() },
    subscriptionPlan: { findMany: vi.fn() },
    digitalProduct: { findMany: vi.fn() },
    digitalOrder: { findFirst: vi.fn() },
  },
  mockCookies: vi.fn(),
  mockHeaders: vi.fn(),
  mockSession: vi.fn(),
}));

vi.mock("next/headers", () => ({ cookies: mockCookies, headers: mockHeaders }));
vi.mock("next-auth", () => ({ getServerSession: mockSession }));
vi.mock("@/shared/db", () => ({ prisma: mockPrisma, db: mockPrisma }));
vi.mock("@/shared/db/prisma", () => ({ default: mockPrisma, prisma: mockPrisma }));
vi.mock("@/shared/lib/rate-limiter", () => ({ enforceRateLimitAsync: vi.fn().mockResolvedValue(null) }));
vi.mock("@/shared/lib/request-security", () => ({ enforceSameOrigin: vi.fn().mockReturnValue(null) }));
vi.mock("@/features/admin/server/admin.service", () => ({
  getPlatformSettingsAsync: vi.fn().mockResolvedValue({ allowRegistration: true }),
}));
vi.mock("@/shared/lib/platform-runtime.server", () => ({
  getPlatformSettingsAsync: vi.fn().mockResolvedValue({ allowRegistration: true }),
}));
vi.mock("@/features/auth/server/email-verification.service", () => ({
  createAndSendVerificationToken: vi.fn().mockResolvedValue({ sent: true }),
}));
vi.mock("@/features/payments/server/zatca-tlv.service", () => ({
  resolvePlatformTaxConfig: vi.fn().mockReturnValue({ vatNumber: "", vatRate: 0.15, sellerName: "AN LINKS" }),
  generateZatcaPhase1TlvBase64: vi.fn().mockReturnValue("QR"),
}));
vi.mock("@/features/bio/server/profile.service", () => ({
  getPublicProfileData: vi.fn(),
  generateProfileMetadata: (input: { displayName: string; bio?: string | null; username: string }, locale = "ar") => ({
    title: `${input.displayName} (@${input.username}) | AN LINKS`,
    description: input.bio || (locale === "en" ? `Official links for ${input.displayName}` : "Official links"),
    openGraph: { title: input.displayName, description: input.bio || "", images: ["/og.png"] },
    twitter: { card: "summary_large_image", title: input.displayName, description: input.bio || "", images: ["/og.png"] },
  }),
}));

import { I18nProvider } from "@/shared/i18n";
import { validateLinkInput } from "@/features/links/validators/link.validator";
import { validateReportInput } from "@/features/bio/validators/report.validator";
import {
  validatePasswordChange,
  validateSaudiIban,
  validateSettingsProfile,
} from "@/features/settings/validators/settings.validator";
import { GET as exportAnalyticsGet } from "@/app/api/analytics/export/route";
import { POST as registerPost } from "@/app/api/auth/register/route";
import { POST as copilotPost } from "@/app/api/ai/copilot/route";
import { processBioAgentQuery } from "@/features/ai/server/ai-bio-agent.service";
import { generateProductBlueprint } from "@/features/ai/server/ai-product-copilot.service";
import { GET as plansGet } from "@/app/api/subscriptions/plans/route";
import { generateMetadata as homeMetadata } from "@/app/page";
import { generateMetadata as featuresMetadata } from "@/app/features/page";
import { DashboardPlanPopover } from "@/features/dashboard/components/DashboardPlanPopover";
import { NfcOrderFormFields, DEFAULT_CARRIERS, DEFAULT_COUNTRIES } from "@/features/nfc-card/components/NfcOrderFormFields";

describe("Audit v6 Task 5: Full ar/en/fr API, Validator, AI & Metadata Parity", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCookies.mockResolvedValue({ get: (name: string) => (name === "NEXT_LOCALE" ? { value: "en" } : undefined) });
    mockHeaders.mockResolvedValue({ get: () => null });
    mockSession.mockResolvedValue({ user: { id: "u_1", email: "c@example.com", role: "ADMIN" } });
  });

  it("localizes client validators under en and fr without leaking Arabic", () => {
    const enLink = validateLinkInput({ title: "", url: "https://x.com", type: "LINK" }, "en");
    expect(enLink.valid).toBe(false);
    expect(enLink.error).not.toMatch(/[\u0600-\u06FF]/);

    const frReport = validateReportInput({ username: "", reason: "spam" }, "fr");
    expect(frReport.valid).toBe(false);
    expect(frReport.error).not.toMatch(/[\u0600-\u06FF]/);

    const enProfile = validateSettingsProfile(
      { displayName: "", email: "a@b.com", username: "ammar" },
      "en"
    );
    expect(enProfile.valid).toBe(false);
    expect(enProfile.error).not.toMatch(/[\u0600-\u06FF]/);

    const enPass = validatePasswordChange("", "short", "mismatch", "en");
    expect(enPass.valid).toBe(false);
    expect(enPass.error).not.toMatch(/[\u0600-\u06FF]/);

    const enIban = validateSaudiIban("US1234", "en");
    expect(enIban.valid).toBe(false);
    expect(enIban.error).not.toMatch(/[\u0600-\u06FF]/);
  });

  it("exports localized analytics CSV headers and active/hidden labels for en and fr", async () => {
    mockPrisma.user.findUnique.mockResolvedValue({ username: "ammar" });
    mockPrisma.dailyProfileStat.findMany.mockResolvedValue([
      { date: new Date("2026-12-01T00:00:00Z"), views: 42 },
    ]);
    mockPrisma.link.findMany.mockResolvedValue([
      { title: "Portfolio", url: "https://example.com", clicksCount: 15, isActive: true },
    ]);

    const enRes = await exportAnalyticsGet(
      new NextRequest("https://anlinks.dev/api/analytics/export?format=csv", {
        headers: { cookie: "anlinks_locale=en" },
      })
    );
    expect(enRes.status).toBe(200);
    const enCsv = await enRes.text();
    expect(enCsv).toContain("Date,Profile Views");
    expect(enCsv).toContain("Link Title,URL,Total Clicks,Status");
    expect(enCsv).toContain('"Active"');
    expect(enCsv).not.toMatch(/[\u0600-\u06FF]/);

    const frRes = await exportAnalyticsGet(
      new NextRequest("https://anlinks.dev/api/analytics/export?format=csv&lang=fr")
    );
    const frCsv = await frRes.text();
    expect(frCsv).toContain("Date,Vues du profil");
    expect(frCsv).not.toMatch(/[\u0600-\u06FF]/);
  });

  it("localizes auth/register default bio, AI copilot, bio-agent, product blueprint, and plans currency fallback", async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(null);
    mockPrisma.user.create.mockImplementationOnce(async ({ data }: { data: Record<string, unknown> }) => ({
      id: "u_new",
      email: "en@example.com",
      username: "enuser1",
      profile: (data.profile as { create: Record<string, unknown> }).create,
    }));

    const regRes = await registerPost(
      new Request("https://anlinks.dev/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie: "NEXT_LOCALE=en" },
        body: JSON.stringify({
          email: "en@example.com",
          password: "StrongPassword123!",
          username: "enuser1",
          displayName: "English User",
        }),
      })
    );
    expect(regRes.status).toBe(201);
    expect(mockPrisma.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          profile: expect.objectContaining({
            create: expect.objectContaining({
              bio: expect.not.stringMatching(/[\u0600-\u06FF]/),
            }),
          }),
        }),
      })
    );

    const copilotRes = await copilotPost(
      new NextRequest("https://anlinks.dev/api/ai/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie: "anlinks_locale=en" },
        body: JSON.stringify({ mode: "bio_suggest", niche: "SaaS Marketing" }),
      })
    );
    const copilotJson = await copilotRes.json();
    expect(copilotJson.success).toBe(true);
    expect(JSON.stringify(copilotJson.suggestions)).not.toMatch(/[\u0600-\u06FF]/);

    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: "c1",
      username: "ammar",
      role: "PRO",
      isSuspended: false,
      isDeleted: false,
      profile: { displayName: "Ammar", bio: "Product Designer", isPublished: true },
      consultations: [],
      links: [{ id: "l1", title: "Site", url: "https://example.com" }],
    });
    mockPrisma.digitalProduct.findMany.mockResolvedValueOnce([]);
    const agentRes = await processBioAgentQuery({ username: "ammar", message: "hello", locale: "en" });
    expect(agentRes.reply).not.toMatch(/[\u0600-\u06FF]/);

    const bpEn = await generateProductBlueprint({ topic: "Creator Economy", language: "en" });
    expect(bpEn.title).not.toMatch(/[\u0600-\u06FF]/);
    expect(bpEn.marketingCopy.callToAction).not.toMatch(/[\u0600-\u06FF]/);

    mockPrisma.currencyConfig.findMany.mockResolvedValueOnce([]);
    mockPrisma.subscriptionPlan.findMany.mockResolvedValueOnce([]);
    const plansRes = await plansGet(
      new NextRequest("https://anlinks.dev/api/subscriptions/plans", {
        headers: { cookie: "NEXT_LOCALE=en" },
      })
    );
    const plansJson = await plansRes.json();
    expect(plansJson.currency.symbol).toBe("SAR");
  });

  it("produces dynamic locale-aware metadata and localizes PlanPopover & NfcOrderFormFields", async () => {
    const homeMetaEn = await homeMetadata();
    expect(String(homeMetaEn.title)).not.toMatch(/[\u0600-\u06FF]/);
    expect(homeMetaEn.openGraph?.locale).toBe("en_US");

    const featuresMetaEn = await featuresMetadata();
    expect(String(featuresMetaEn.title)).not.toMatch(/[\u0600-\u06FF]/);

    const popoverFr = renderToStaticMarkup(
      <I18nProvider initialLocale="fr">
        <DashboardPlanPopover
          planData={{
            planName: "الباقة الاحترافية",
            planNameEn: "Pro Creator",
            planSlug: "pro",
            isSubscribed: true,
            billingCycle: "MONTHLY",
            currentPeriodEnd: null,
            amountPaid: 79,
            currency: "SAR",
            quotas: { linksUsed: 1, linksMax: 100, customDomain: true, removeBranding: true },
          }}
          onClose={() => {}}
        />
      </I18nProvider>
    );
    expect(popoverFr).toContain("Créateur Pro");
    expect(popoverFr).not.toMatch(/[\u0600-\u06FF]/);

    const nfcEn = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <NfcOrderFormFields
          recipientName=""
          setRecipientName={() => {}}
          phoneNumber=""
          setPhoneNumber={() => {}}
          country="SA"
          setCountry={() => {}}
          city=""
          setCity={() => {}}
          district=""
          setDistrict={() => {}}
          streetAddress=""
          setStreetAddress={() => {}}
          postalCode=""
          setPostalCode={() => {}}
          carrier="SMSA"
          setCarrier={() => {}}
          carriers={DEFAULT_CARRIERS}
          countries={DEFAULT_COUNTRIES}
          selectedCarrier={DEFAULT_CARRIERS[0]}
          cardPrice={99}
          total={127}
        />
      </I18nProvider>
    );
    expect(nfcEn).toContain("Saudi Arabia");
    expect(nfcEn).not.toMatch(/[\u0600-\u06FF]/);
  });
});
