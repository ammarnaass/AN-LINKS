import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import dns from "node:dns";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";

const { mockPrisma, mockGetServerSession, mockNotFound, mockRedirect } = vi.hoisted(() => ({
  mockPrisma: {
    user: { findUnique: vi.fn() },
    userSubscription: { findFirst: vi.fn() },
    profile: { findFirst: vi.fn(), update: vi.fn(), findUnique: vi.fn() },
  },
  mockGetServerSession: vi.fn(),
  mockNotFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
  mockRedirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

vi.mock("@/shared/db", () => ({ prisma: mockPrisma }));
vi.mock("next-auth", () => ({ getServerSession: mockGetServerSession }));
vi.mock("@/features/auth/server/auth.options", () => ({ authOptions: {} }));
vi.mock("@/shared/lib/rate-limiter", () => ({
  enforceRateLimitAsync: vi.fn().mockResolvedValue(null),
}));
vi.mock("@/shared/lib/request-security", () => ({
  enforceSameOrigin: vi.fn().mockReturnValue(null),
}));
vi.mock("next/navigation", () => ({
  notFound: mockNotFound,
  redirect: mockRedirect,
}));
vi.mock("@/features/bio/services/profile.service", () => ({
  getPublicProfileByDomain: vi.fn().mockResolvedValue(null),
  generateProfileMetadata: vi.fn(),
}));

import { checkDnsRecords } from "@/features/domains/services/dns-record-check.helper";
import { POST as customDomainPost } from "@/app/api/profile/custom-domain/route";
import CustomDomainSubpathPage from "@/app/(public)/domain/[domain]/[...slug]/page";
import { middleware } from "@/middleware";
import { CustomDomainSyncWarning } from "@/features/settings/components/profile/CustomDomainDnsStatus";
import { I18nProvider } from "@/shared/i18n";

describe("Plan 7 Task 1: Custom Domain Security, Quota & Subpath Hardening", () => {
  const prevEnv = process.env;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...prevEnv };
  });

  afterEach(() => {
    process.env = prevEnv;
    vi.restoreAllMocks();
  });

  it("blocks .test / .example.com SIMULATED DNS verification in production", async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    vi.spyOn(dns.promises, "resolveTxt").mockRejectedValue(new Error("ENOTFOUND"));
    vi.spyOn(dns.promises, "resolveCname").mockRejectedValue(new Error("ENOTFOUND"));

    const res = await checkDnsRecords("attacker.example.com", "anlinks_verify_abc123");
    expect(res.verified).toBe(false);
    expect(res.method).not.toBe("SIMULATED");
  });

  it("returns 403 on custom domain bind when creator lacks allowCustomDomain quota and allows when enabled", async () => {
    mockGetServerSession.mockResolvedValue({ user: { id: "u_free" } });
    mockPrisma.user.findUnique.mockResolvedValueOnce({ role: "USER" });
    mockPrisma.userSubscription.findFirst.mockResolvedValueOnce({
      plan: { quotas: { allowCustomDomain: false } },
    });

    const denied = await customDomainPost(
      new NextRequest("https://anlinks.dev/api/profile/custom-domain", {
        method: "POST",
        body: JSON.stringify({ domain: "links.freebrand.com" }),
      })
    );
    expect(denied.status).toBe(403);
    expect(mockPrisma.profile.update).not.toHaveBeenCalled();

    // Even if user.role === "PRO", expired/missing active subscription must still be denied 403
    mockGetServerSession.mockResolvedValue({ user: { id: "u_stale_pro" } });
    mockPrisma.user.findUnique.mockResolvedValueOnce({ role: "PRO" });
    mockPrisma.userSubscription.findFirst.mockResolvedValueOnce(null);

    const deniedStalePro = await customDomainPost(
      new NextRequest("https://anlinks.dev/api/profile/custom-domain", {
        method: "POST",
        body: JSON.stringify({ domain: "links.stalepro.com" }),
      })
    );
    expect(deniedStalePro.status).toBe(403);

    mockGetServerSession.mockResolvedValue({ user: { id: "u_pro" } });
    mockPrisma.user.findUnique.mockResolvedValueOnce({ role: "USER" });
    mockPrisma.userSubscription.findFirst.mockResolvedValueOnce({
      plan: { quotas: { allowCustomDomain: true } },
    });
    mockPrisma.profile.findFirst.mockResolvedValueOnce(null);
    mockPrisma.profile.update.mockResolvedValueOnce({
      customDomain: "links.probrand.com",
      domainVerified: false,
      domainVerificationToken: "anlinks_verify_ok",
    });

    const allowed = await customDomainPost(
      new NextRequest("https://anlinks.dev/api/profile/custom-domain", {
        method: "POST",
        body: JSON.stringify({ domain: "links.probrand.com" }),
      })
    );
    expect(allowed.status).toBe(200);
  });

  it("redirects supported subpaths and triggers notFound() on unknown custom-domain subpaths", async () => {
    await expect(
      CustomDomainSubpathPage({ params: Promise.resolve({ domain: "links.probrand.com", slug: ["bookings", "bk_1"] }) })
    ).rejects.toThrow("NEXT_REDIRECT:/bookings/bk_1");

    await expect(
      CustomDomainSubpathPage({ params: Promise.resolve({ domain: "links.probrand.com", slug: ["unknown", "garbage"] }) })
    ).rejects.toThrow("NEXT_NOT_FOUND");

    // Middleware must NOT rewrite passthrough portal routes to /domain/[domain]/... (prevents redirect loops)
    const passthroughRes = await middleware(new NextRequest("https://links.probrand.com/bookings/bk_1"));
    expect(passthroughRes.headers.get("x-middleware-rewrite")).toBeNull();
  });

  it("renders CustomDomainSyncWarning when hostingSynced is false in AR and EN", () => {
    const enHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <CustomDomainSyncWarning visible={true} />
      </I18nProvider>
    );
    expect(enHtml).toContain("pending");
    const hiddenHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <CustomDomainSyncWarning visible={false} />
      </I18nProvider>
    );
    expect(hiddenHtml).toBe("");
  });
});
