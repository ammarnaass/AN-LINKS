import { describe, it, expect, beforeEach, vi } from "vitest";
import crypto from "crypto";
import { NextRequest } from "next/server";

const {
  mockGetToken,
  mockUserFindUnique,
  mockAuditFindMany,
  mockAuditCreate,
  mockSessionFindMany,
  mockSessionUpdateMany,
  mockGetServerAuthStatus,
  mockGetPlatformSettingsAsync,
  mockResetFindFirst,
  mockResetDeleteMany,
  mockTransaction,
} = vi.hoisted(() => ({
  mockGetToken: vi.fn(),
  mockUserFindUnique: vi.fn(),
  mockAuditFindMany: vi.fn(),
  mockAuditCreate: vi.fn(),
  mockSessionFindMany: vi.fn(),
  mockSessionUpdateMany: vi.fn(),
  mockGetServerAuthStatus: vi.fn(),
  mockGetPlatformSettingsAsync: vi.fn(),
  mockResetFindFirst: vi.fn(),
  mockResetDeleteMany: vi.fn(),
  mockTransaction: vi.fn(),
}));

vi.mock("next-auth/jwt", () => ({
  getToken: mockGetToken,
}));

vi.mock("@/shared/db", () => ({
  prisma: {
    user: { findUnique: mockUserFindUnique },
    userSession: {
      findMany: mockSessionFindMany,
      updateMany: mockSessionUpdateMany,
    },
    securityAuditLog: { findMany: mockAuditFindMany, create: mockAuditCreate },
    passwordResetToken: { findFirst: mockResetFindFirst, deleteMany: mockResetDeleteMany },
    userTwoFactorAuth: { findUnique: vi.fn() },
    $transaction: mockTransaction,
  },
}));

vi.mock("@/features/auth/server/session-guard", () => ({
  getServerAuthStatus: mockGetServerAuthStatus,
}));

vi.mock("@/features/affiliate/server/affiliate.service", () => ({
  recordReferralAttribution: vi.fn(),
}));

import {
  sanitizeCallbackUrl,
  resolvePostAuthDestination,
} from "@/features/auth/utils/auth-ui.utils";
import { provisionOAuthUser } from "@/features/auth/server/oauth-provision.service";
import { getClientIp } from "@/shared/lib/rate-limiter";
import { middleware } from "@/middleware";
import { GET as sessionsGet } from "@/app/api/auth/sessions/route";
import {
  validatePasswordChange,
  validateSettingsProfile,
} from "@/features/settings/validators/settings.validator";
import { verifyAndResetPassword } from "@/features/auth/services/password-reset.service";
import { createDynamicAuthOptions } from "@/features/auth/server/dynamic-auth";
import * as oauthSettings from "@/features/admin/services/oauth-settings.service";
import * as adminServiceModule from "@/features/admin/services/admin.service";
import CredentialsProvider from "next-auth/providers/credentials";

describe("Phase 34 Final Security & Contract Hardening Suite", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(adminServiceModule, "getPlatformSettingsAsync").mockImplementation(
      mockGetPlatformSettingsAsync
    );
    mockGetPlatformSettingsAsync.mockResolvedValue({
      allowRegistration: true,
      maintenanceMode: false,
      rateLimitMaxAttempts: 10,
    });
    mockSessionUpdateMany.mockResolvedValue({ count: 1 });
    mockSessionFindMany.mockResolvedValue([]);
    mockAuditCreate.mockResolvedValue({});
  });

  it("blocks ASCII tab / control-character open redirects like /\\t/evil.com in sanitizeCallbackUrl", () => {
    expect(sanitizeCallbackUrl("/\t/evil.com")).toBe("/dashboard");
    expect(sanitizeCallbackUrl("/\u0000/evil.com")).toBe("/dashboard");
    expect(sanitizeCallbackUrl("/dashboard/links?tab=1#top")).toBe("/dashboard/links?tab=1#top");
  });

  it("blocks dual-binding pre-hijack when OAuth user changed email to unverified victim email", async () => {
    // Existing OAuth account whose email was changed to victim@example.com (emailVerified=null)
    mockUserFindUnique.mockResolvedValueOnce({
      id: "attacker_oauth_id",
      email: "victim@example.com",
      username: "attacker",
      role: "USER",
      passwordHash: null,
      emailVerified: null,
      isSuspended: false,
      profile: null,
    });
    // Attacker's bound link was for attacker@gmail.com, not victim@example.com
    mockAuditFindMany.mockResolvedValueOnce([
      {
        details: {
          provider: "google",
          providerAccountId: "sub_attacker",
          email: "attacker@gmail.com",
        },
      },
    ]);

    const res = await provisionOAuthUser("victim@example.com", "Victim", null, null, {
      emailVerified: true,
      provider: "google",
      providerAccountId: "sub_victim",
    });
    expect(res).toBeNull();
  });

  it("guards getClientIp against IPv4-mapped IPv6 private hops and strict IPv4 format", () => {
    const req = new Request("http://localhost:3000/api/auth/login", {
      headers: {
        "x-forwarded-for": "198.51.100.44, ::ffff:127.0.0.1, 100.64.0.9",
      },
    });
    expect(getClientIp(req)).toBe("198.51.100.44");

    const invalidReq = new Request("http://localhost:3000/api/auth/login", {
      headers: {
        "cf-connecting-ip": "999.999.1.1",
      },
    });
    expect(getClientIp(invalidReq)).toBe("127.0.0.1");
  });

  it("blocks /api/auth/sessions during maintenance mode while allowing /api/auth/oauth-status", async () => {
    process.env.UPSTASH_REDIS_REST_URL = "https://redis.example.test";
    process.env.UPSTASH_REDIS_REST_TOKEN = "secret";
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async () => {
      return new Response(JSON.stringify({ result: JSON.stringify({ maintenanceMode: true }) }));
    });
    mockGetToken.mockResolvedValue({ id: "u1", role: "USER", sessionToken: "s1" });

    const sessRes = await middleware(new NextRequest("http://localhost:3000/api/auth/sessions"));
    expect(sessRes.status).toBe(503);

    const oauthStatusRes = await middleware(
      new NextRequest("http://localhost:3000/api/auth/oauth-status")
    );
    expect(oauthStatusRes.status).toBe(200);

    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    fetchSpy.mockRestore();
  });

  it("uses metadata-only refresh on GET /api/auth/sessions without extending short session expiresAt", async () => {
    mockGetServerAuthStatus.mockResolvedValueOnce({
      isAuthenticated: true,
      isRegistered: true,
      isAdmin: false,
      user: { id: "u1", username: "ali", role: "USER" },
      sessionToken: "short_sess_tok",
    });

    const res = await sessionsGet(new NextRequest("http://localhost:3000/api/auth/sessions"));
    expect(res.status).toBe(200);
    expect(mockSessionUpdateMany).toHaveBeenCalledTimes(1);
    const updateArg = mockSessionUpdateMany.mock.calls[0][0];
    expect(updateArg.where).toEqual({ sessionToken: "short_sess_tok", isActive: true });
    expect(updateArg.data.expiresAt).toBeUndefined();
  });

  it("normalizes literal escaped newlines in Apple .p8 key and preserves pkce+state checks", async () => {
    const { privateKey } = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" });
    const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
    const escapedPem = pem.replace(/\n/g, "\\n");

    vi.spyOn(oauthSettings, "getActiveRuntimeOAuthConfigs").mockResolvedValueOnce([
      {
        provider: "apple",
        clientId: "dev.anlinks.app",
        clientSecret: escapedPem,
        extraConfig: { teamId: "TEAM999", keyId: "KEY888" },
      },
    ]);

    const buildFn = createDynamicAuthOptions({
      providers: [CredentialsProvider({ credentials: {}, async authorize() { return null; } })],
    });
    const opts = await buildFn();
    const apple = opts.providers[0] as unknown as {
      options: { clientSecret: string; checks: string[] };
    };
    expect(apple.options.clientSecret.split(".")).toHaveLength(3);
    expect(apple.options.checks).toEqual(["pkce", "state"]);
  });

  it("resolves paid ?plan= destination when no callbackUrl is present", () => {
    const withPlan = new URLSearchParams("plan=pro");
    expect(resolvePostAuthDestination(withPlan, "/dashboard")).toBe("/checkout?plan=pro");

    const withCallbackAndPlan = new URLSearchParams("plan=pro&callbackUrl=%2Fdashboard%2Flinks");
    expect(resolvePostAuthDestination(withCallbackAndPlan, "/dashboard")).toBe("/dashboard/links");
  });

  it("rejects non-string password payloads and verifies user email on verifyAndResetPassword", async () => {
    const nonStr = validatePasswordChange(12345678 as never, "ValidPass@123", "ValidPass@123");
    expect(nonStr.valid).toBe(false);

    const longName = validateSettingsProfile({
      displayName: "أ".repeat(85),
      email: "user@example.com",
      username: "valid_user",
    });
    expect(longName.valid).toBe(false);

    const txUserUpdate = vi.fn().mockResolvedValue({});
    mockResetFindFirst.mockResolvedValueOnce({
      id: "rst_1",
      email: "user@example.com",
      expiresAt: new Date(Date.now() + 60_000),
    });
    mockUserFindUnique.mockResolvedValueOnce({
      id: "u_reset",
      email: "user@example.com",
      emailVerified: null,
      isSuspended: false,
    });
    mockTransaction.mockImplementationOnce(async (fn: (tx: unknown) => Promise<boolean>) => {
      return fn({
        passwordResetToken: { deleteMany: vi.fn().mockResolvedValue({ count: 1 }) },
        user: { update: txUserUpdate },
        userSession: { updateMany: vi.fn() },
        securityAuditLog: { create: vi.fn() },
      });
    });

    const resetRes = await verifyAndResetPassword("valid_tok", "NewValidPass@123");
    expect(resetRes.ok).toBe(true);
    expect(txUserUpdate.mock.calls[0][0].data.emailVerified).toBeInstanceOf(Date);
  });
});
