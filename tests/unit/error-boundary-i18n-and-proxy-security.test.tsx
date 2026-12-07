import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";

const { mockPrisma, mockResolveNfcScan } = vi.hoisted(() => ({
  mockPrisma: {
    user: { findUnique: vi.fn(), updateMany: vi.fn() },
    creatorSubscriber: { updateMany: vi.fn() },
    $transaction: vi.fn(),
  },
  mockResolveNfcScan: vi.fn(),
}));

vi.mock("@/shared/db", () => ({ prisma: mockPrisma }));
vi.mock("@/shared/lib/rate-limiter", async () => {
  const ipMod = await vi.importActual<typeof import("@/shared/lib/rate-limit-ip")>("@/shared/lib/rate-limit-ip");
  return {
    enforceRateLimitAsync: vi.fn().mockResolvedValue(null),
    getClientIp: ipMod.getClientIp,
  };
});
vi.mock("@/features/analytics/server", () => ({
  shouldCountClick: vi.fn().mockReturnValue(false),
}));
vi.mock("@/features/nfc-card/services/nfc-card.service", () => ({
  resolveNfcScan: mockResolveNfcScan,
}));
vi.mock("@/features/nfc-card/services/nfc-scan.service", () => ({
  getNfcAppOrigin: (origin: string) => origin || "https://anlinks.dev",
}));

import GlobalErrorPage from "@/app/error";
import GlobalRootError from "@/app/global-error";
import { GET as nfcScanGet } from "@/app/nfc/[code]/route";
import { GET as newsletterUnsubGet } from "@/app/api/newsletter/unsubscribe/route";
import { GET as bioUnsubGet } from "@/app/api/bio/[username]/unsubscribe/route";
import { createUnsubscribeSignature } from "@/shared/lib/html-escape";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { getClientIp } from "@/shared/lib/rate-limit-ip";

describe("Plan 6 Task 5: Global Error & Public HTML i18n/RTL + Proxy Origin Hardening", () => {
  const prevEnv = process.env;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...prevEnv };
  });

  afterEach(() => {
    process.env = prevEnv;
    vi.unstubAllGlobals();
  });

  it("renders error.tsx and global-error.tsx in English/French with dir=ltr when anlinks_locale cookie or navigator.language is en/fr", () => {
    vi.stubGlobal("document", { cookie: "anlinks_locale=en" });
    const enErrHtml = renderToStaticMarkup(
      <GlobalErrorPage error={new Error("boom")} reset={vi.fn()} />
    );
    const enRootHtml = renderToStaticMarkup(
      <GlobalRootError error={new Error("root boom")} reset={vi.fn()} />
    );

    expect(enErrHtml).toContain('dir="ltr"');
    expect(enErrHtml).not.toContain("font-cairo");
    expect(enErrHtml).toContain("Something went wrong");
    expect(enRootHtml).toContain('lang="en"');
    expect(enRootHtml).toContain('dir="ltr"');
    expect(enRootHtml).toContain("Unable to load");

    vi.stubGlobal("document", { cookie: "anlinks_locale=fr" });
    const frErrHtml = renderToStaticMarkup(
      <GlobalErrorPage error={new Error("boom")} reset={vi.fn()} />
    );
    expect(frErrHtml).toContain('dir="ltr"');
    expect(frErrHtml).toContain("Une erreur inattendue");
  });

  it("renders localized dir=ltr HTML for disabled NFC cards and newsletter/bio unsubscribe routes", async () => {
    mockResolveNfcScan.mockResolvedValueOnce({ status: "DISABLED", cardTitle: "Pro Card" });
    const nfcRes = await nfcScanGet(
      new NextRequest("https://anlinks.dev/nfc/abc?lang=fr"),
      { params: Promise.resolve({ code: "abc" }) }
    );
    const nfcHtml = await nfcRes.text();
    expect(nfcHtml).toContain('lang="fr"');
    expect(nfcHtml).toContain('dir="ltr"');
    expect(nfcHtml).toContain("Carte NFC");

    const sig = createUnsubscribeSignature("platform", "user@example.com");
    const nlRes = await newsletterUnsubGet(
      new NextRequest(`https://anlinks.dev/api/newsletter/unsubscribe?email=user@example.com&sig=${sig}&lang=en`, {
        headers: { cookie: "anlinks_locale=en" },
      })
    );
    const nlHtml = await nlRes.text();
    expect(nlHtml).toContain('lang="en"');
    expect(nlHtml).toContain('dir="ltr"');
    expect(nlHtml).toContain("unsubscribed");

    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: "cr_1", profile: { displayName: "Creator" } });
    mockPrisma.creatorSubscriber.updateMany.mockResolvedValueOnce({ count: 1 });
    const creatorSig = createUnsubscribeSignature("cr_1", "fan@example.com");
    const bioRes = await bioUnsubGet(
      new NextRequest(`https://anlinks.dev/api/bio/ahmad/unsubscribe?email=fan@example.com&sig=${creatorSig}`, {
        headers: { "accept-language": "fr-FR,fr;q=0.9" },
      }),
      { params: Promise.resolve({ username: "ahmad" }) }
    );
    const bioHtml = await bioRes.text();
    expect(bioHtml).toContain('lang="fr"');
    expect(bioHtml).toContain('dir="ltr"');
    expect(bioHtml).toContain("Désinscription");
  });

  it("ignores spoofed x-forwarded-host in enforceSameOrigin unless VERCEL or TRUST_PROXY_HEADERS is enabled", () => {
    delete process.env.VERCEL;
    delete process.env.VERCEL_URL;
    delete process.env.TRUST_PROXY_HEADERS;

    const spoofedReq = new NextRequest("https://anlinks.dev/api/settings/profile", {
      method: "POST",
      headers: {
        host: "anlinks.dev",
        origin: "https://evil.attacker",
        "x-forwarded-host": "evil.attacker",
        "x-forwarded-proto": "https",
      },
    });
    const blocked = enforceSameOrigin(spoofedReq);
    expect(blocked?.status).toBe(403);

    process.env.TRUST_PROXY_HEADERS = "true";
    const proxiedReq = new NextRequest("http://internal-upstream:3000/api/settings/profile", {
      method: "POST",
      headers: {
        host: "internal-upstream:3000",
        origin: "https://app.anlinks.dev",
        "x-forwarded-host": "app.anlinks.dev",
        "x-forwarded-proto": "https",
      },
    });
    expect(enforceSameOrigin(proxiedReq)).toBeNull();
  });

  it("extracts trusted rightmost public hop from x-vercel-forwarded-for and honors TRUST_CLOUDFLARE_HEADERS in production", () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    process.env.VERCEL = "1";
    const vercelReq = new Request("https://anlinks.dev/api/test", {
      headers: { "x-vercel-forwarded-for": "1.2.3.4, 198.51.100.88, 10.0.0.5" },
    });
    expect(getClientIp(vercelReq)).toBe("198.51.100.88");

    delete process.env.VERCEL;
    delete process.env.VERCEL_URL;
    process.env.TRUST_CLOUDFLARE_HEADERS = "true";
    const cfReq = new Request("https://anlinks.dev/api/test", {
      headers: { "cf-connecting-ip": "203.0.113.42" },
    });
    expect(getClientIp(cfReq)).toBe("203.0.113.42");
  });
});
