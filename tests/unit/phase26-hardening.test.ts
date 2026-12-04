import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

const { mockPrisma, mockGetSession, mockRequireAdmin, mockGetToken } = vi.hoisted(() => ({
  mockPrisma: {
    user: { findUnique: vi.fn() },
    userSession: { findUnique: vi.fn(), update: vi.fn().mockResolvedValue({}) },
    profile: { findUnique: vi.fn(), update: vi.fn() },
    creatorSubscriber: { count: vi.fn(), findMany: vi.fn() },
    newsletterBroadcast: { count: vi.fn(), findMany: vi.fn() },
    platformSetting: { findUnique: vi.fn(), upsert: vi.fn() },
  },
  mockGetSession: vi.fn(),
  mockRequireAdmin: vi.fn(),
  mockGetToken: vi.fn(),
}));

vi.mock("@/shared/db", () => ({ prisma: mockPrisma }));
vi.mock("next-auth", () => ({ getServerSession: mockGetSession }));
vi.mock("next-auth/jwt", () => ({ getToken: mockGetToken }));
vi.mock("@/features/admin/server/admin.guard", () => ({ requireAdminSession: mockRequireAdmin }));
vi.mock("@/shared/lib/rate-limiter", async (orig) => {
  const actual = await orig<typeof import("@/shared/lib/rate-limiter")>();
  return { ...actual, enforceRateLimitAsync: vi.fn().mockResolvedValue(null) };
});

import { middleware } from "@/middleware";
import { GET as exportGet } from "@/app/api/settings/export/route";
import { GET as adminNewsletterGet } from "@/app/api/admin/newsletter/route";
import { updatePlatformSettingsAsync } from "@/features/admin/services/admin.service";
import { verifyCustomDomain } from "@/features/domains/services/dns-verification.service";
import { buildGeoRatesFromConfigs, convertAndFormatPrice } from "@/features/scarcity/server/geo-pricing.service";

describe("Phase 26 Infrastructure & UI Hardening Suite", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it("enforces Redis-backed maintenance mode in middleware while allowing ADMIN users and /admin", async () => {
    process.env.UPSTASH_REDIS_REST_URL = "https://redis.example.test";
    process.env.UPSTASH_REDIS_REST_TOKEN = "tok_test";

    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ result: JSON.stringify({ maintenanceMode: true, maintenanceMessage: "صيانة سريعة" }) }), {
        status: 200,
      })
    );

    mockGetToken.mockResolvedValue(null);
    const visitorRes = await middleware(new NextRequest("http://localhost:3000/ammar", { headers: { host: "localhost:3000" } }));
    expect(visitorRes.status).toBe(503);

    mockGetToken.mockResolvedValue({ role: "ADMIN" });
    const adminRes = await middleware(new NextRequest("http://localhost:3000/dashboard", { headers: { host: "localhost:3000" } }));
    expect(adminRes.status).not.toBe(503);
  });

  it("persists PlatformSetting to DB and syncs maintenance flag to Redis", async () => {
    process.env.UPSTASH_REDIS_REST_URL = "https://redis.example.test";
    process.env.UPSTASH_REDIS_REST_TOKEN = "tok_test";
    mockPrisma.platformSetting.upsert.mockResolvedValue({ id: "global" });
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ result: "OK" }), { status: 200 }));

    const result = await updatePlatformSettingsAsync({ maintenanceMode: true, allowRegistration: false });
    expect(result.ok).toBe(true);
    expect(mockPrisma.platformSetting.upsert).toHaveBeenCalledTimes(1);
    expect(fetchSpy).toHaveBeenCalledWith(
      "https://redis.example.test/set/platform:maintenance",
      expect.objectContaining({ method: "POST" })
    );
  });

  it("syncs verified custom domain with Vercel Domains API when configured", async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "test";
    process.env.VERCEL_PROJECT_ID = "prj_123";
    process.env.VERCEL_API_TOKEN = "vtok_abc";

    mockPrisma.profile.findUnique.mockResolvedValue({
      customDomain: "links.creator.test",
      domainVerificationToken: "anlinks_verify_123",
      domainVerified: false,
    });
    mockPrisma.profile.update.mockResolvedValue({});
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ name: "links.creator.test" }), { status: 200 }));

    const res = await verifyCustomDomain("user_1");
    expect(res.verified).toBe(true);
    expect((res as { hostingSynced?: boolean }).hostingSynced).toBe(true);
    expect(fetchSpy).toHaveBeenCalledWith(
      "https://api.vercel.com/v10/projects/prj_123/domains",
      expect.objectContaining({ method: "POST" })
    );
  });

  it("returns Cache-Control: no-store on GDPR data exports (CSV and JSON)", async () => {
    mockGetSession.mockResolvedValue({ user: { id: "u_1", username: "ammar", role: "USER", sessionToken: "tok_1" } });
    mockPrisma.userSession.findUnique.mockResolvedValue({ isActive: true, expiresAt: null });
    mockPrisma.user.findUnique.mockResolvedValue({
      id: "u_1",
      email: "a@b.com",
      username: "ammar",
      createdAt: new Date(),
      profile: { displayName: "Ammar" },
      links: [],
      socials: [],
    });

    const csvRes = await exportGet(new NextRequest("http://localhost:3000/api/settings/export?format=csv"));
    expect(csvRes.headers.get("Cache-Control")).toBe("no-store");

    const jsonRes = await exportGet(new NextRequest("http://localhost:3000/api/settings/export?format=json"));
    expect(jsonRes.headers.get("Cache-Control")).toBe("no-store");
  });

  it("supports subscriber pagination in GET /api/admin/newsletter", async () => {
    mockRequireAdmin.mockResolvedValue({ authorized: true, user: { id: "admin_1" } });
    mockPrisma.creatorSubscriber.count.mockResolvedValueOnce(75).mockResolvedValueOnce(70);
    mockPrisma.newsletterBroadcast.count.mockResolvedValueOnce(2).mockResolvedValueOnce(2);
    mockPrisma.creatorSubscriber.findMany.mockResolvedValue(new Array(25).fill({ id: "sub", email: "x@y.com", status: "ACTIVE", createdAt: new Date() }));
    mockPrisma.newsletterBroadcast.findMany.mockResolvedValue([]);

    const res = await adminNewsletterGet(new NextRequest("http://localhost:3000/api/admin/newsletter?page=2&limit=50"));
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.pagination).toEqual({ page: 2, limit: 50, totalSubscribers: 75, hasMore: false });
    expect(mockPrisma.creatorSubscriber.findMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 50, take: 50 }));
  });

  it("uses dynamic CurrencyConfig overrides in convertAndFormatPrice", () => {
    const dynamicMap = buildGeoRatesFromConfigs([
      { code: "SAR", symbol: "ر.س", exchangeRateToUSD: 3.75 },
      { code: "AED", symbol: "د.إ", exchangeRateToUSD: 3.675 },
    ]);
    const converted = convertAndFormatPrice(100, "SAR", "AED", dynamicMap);
    expect(converted.convertedPrice).toBe(98);
    expect(converted.targetCurrency).toBe("AED");
  });
});
