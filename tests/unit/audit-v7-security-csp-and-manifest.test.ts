import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockCookies, mockHeaders } = vi.hoisted(() => ({
  mockCookies: vi.fn(),
  mockHeaders: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: mockCookies,
  headers: mockHeaders,
}));

import { buildContentSecurityPolicy } from "@/features/auth/server/edge-csp.helper";
import nextConfig, { buildAllowedImageRemotePatterns } from "../../next.config";
import manifest from "@/app/manifest";

describe("Audit v7 Task 4 — CSP, Image Allowlist & Localized Manifest", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCookies.mockResolvedValue({ get: () => undefined });
    mockHeaders.mockResolvedValue({ get: () => null });
  });

  it("omits unsafe-eval in production CSP while adding strict directives", () => {
    const prodCsp = buildContentSecurityPolicy({ NODE_ENV: "production" });
    expect(prodCsp).not.toContain("'unsafe-eval'");
    expect(prodCsp).toContain("object-src 'none'");
    expect(prodCsp).toContain("base-uri 'self'");
    expect(prodCsp).toContain("form-action 'self'");

    const devCsp = buildContentSecurityPolicy({ NODE_ENV: "development" });
    expect(devCsp).toContain("'unsafe-eval'");
    expect(devCsp).toContain("object-src 'none'");
  });

  it("drops wildcard image hostname and allows explicit + dynamic storage hosts", () => {
    const staticPatterns = nextConfig.images?.remotePatterns || [];
    expect(staticPatterns.some((p) => "hostname" in p && p.hostname === "**")).toBe(false);

    const patterns = buildAllowedImageRemotePatterns({
      NODE_ENV: "production",
      S3_PUBLIC_URL: "https://cdn.example-bucket.com/media",
      R2_PUBLIC_URL: "https://assets.r2.dev",
    });
    const hostnames = patterns.map((p) => p.hostname);
    expect(hostnames).not.toContain("**");
    expect(hostnames).toContain("lh3.googleusercontent.com");
    expect(hostnames).toContain("avatars.githubusercontent.com");
    expect(hostnames).toContain("cdn.discordapp.com");
    expect(hostnames).toContain("images.unsplash.com");
    expect(hostnames).toContain("*.public.blob.vercel-storage.com");
    expect(hostnames).toContain("cdn.example-bucket.com");
    expect(hostnames).toContain("assets.r2.dev");
  });

  it("returns localized web manifest per request locale cookie (ar/en/fr)", async () => {
    mockCookies.mockResolvedValueOnce({
      get: (k: string) => (k === "NEXT_LOCALE" ? { value: "en" } : undefined),
    });
    const enManifest = await manifest();
    expect(enManifest.lang).toBe("en");
    expect(enManifest.dir).toBe("ltr");
    expect(enManifest.name).toBeTruthy();
    expect(enManifest.description).toBeTruthy();

    mockCookies.mockResolvedValueOnce({
      get: (k: string) => (k === "NEXT_LOCALE" ? { value: "fr" } : undefined),
    });
    const frManifest = await manifest();
    expect(frManifest.lang).toBe("fr");
    expect(frManifest.dir).toBe("ltr");
    expect(frManifest.name).not.toBe(enManifest.name);

    mockCookies.mockResolvedValueOnce({
      get: () => undefined,
    });
    const arManifest = await manifest();
    expect(arManifest.lang).toBe("ar");
    expect(arManifest.dir).toBe("rtl");
  });
});
