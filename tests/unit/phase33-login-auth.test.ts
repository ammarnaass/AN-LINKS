import { describe, it, expect, beforeEach, vi } from "vitest";
import React from "react";
import { NextRequest } from "next/server";

const {
  mockGetToken,
  mockUserFindUnique,
  mockUserCreate,
  mockSessionUpsert,
  mockSessionFindUnique,
  mockAuditFindMany,
  mockAuditCreate,
  mockGetServerAuthStatus,
  mockRedirect,
  mockGetPlatformSettingsAsync,
} = vi.hoisted(() => ({
  mockGetToken: vi.fn(),
  mockUserFindUnique: vi.fn(),
  mockUserCreate: vi.fn(),
  mockSessionUpsert: vi.fn(),
  mockSessionFindUnique: vi.fn(),
  mockAuditFindMany: vi.fn(),
  mockAuditCreate: vi.fn(),
  mockGetServerAuthStatus: vi.fn(),
  mockRedirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  mockGetPlatformSettingsAsync: vi.fn(),
}));

vi.mock("next-auth/jwt", () => ({
  getToken: mockGetToken,
}));

vi.mock("next/navigation", () => ({
  redirect: mockRedirect,
}));

vi.mock("@/shared/db", () => ({
  prisma: {
    user: { findUnique: mockUserFindUnique, create: mockUserCreate },
    userSession: { upsert: mockSessionUpsert, findUnique: mockSessionFindUnique, findMany: vi.fn() },
    securityAuditLog: { findMany: mockAuditFindMany, create: mockAuditCreate },
  },
}));

vi.mock("@/features/auth/server/session-guard", () => ({
  getServerAuthStatus: mockGetServerAuthStatus,
}));

vi.mock("@/features/affiliate/server/affiliate.service", () => ({
  recordReferralAttribution: vi.fn(),
}));

import { provisionOAuthUser } from "@/features/auth/server/oauth-provision.service";
import { authOptions } from "@/features/auth/server/auth.options";
import { getClientIp } from "@/shared/lib/rate-limiter";
import { markUserAuthStateInEdge } from "@/features/auth/server/session-revocation.service";
import { middleware } from "@/middleware";
import DashboardLayout from "@/app/(dashboard)/layout";
import { buildPreservedAuthHref } from "@/features/auth/utils/auth-ui.utils";
import * as adminServiceModule from "@/features/admin/services/admin.service";

describe("Phase 33 Login & Auth Hardening Suite", () => {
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
    mockSessionUpsert.mockResolvedValue({});
    mockAuditCreate.mockResolvedValue({});
  });

  it("allows returning Facebook OAuth users via bound OAUTH_LINK while rejecting unbound Facebook impersonation", async () => {
    // 1st sign-in: creates user and records OAUTH_LINK
    mockUserFindUnique.mockResolvedValueOnce(null);
    mockUserFindUnique.mockResolvedValueOnce(null); // username uniqueness check
    mockUserCreate.mockResolvedValueOnce({
      id: "fb_user_1",
      email: "fb@example.com",
      username: "fbuser",
      role: "USER",
      profile: { displayName: "FB User", avatarUrl: null },
    });

    const firstLogin = await provisionOAuthUser("fb@example.com", "FB User", null, null, {
      emailVerified: false,
      provider: "facebook",
      providerAccountId: "fb_acct_123",
    });
    expect(firstLogin?.id).toBe("fb_user_1");
    expect(mockAuditCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: "fb_user_1",
          eventType: "OAUTH_LINK",
        }),
      })
    );

    // 2nd sign-in with matching providerAccountId succeeds even when emailVerified=false
    mockUserFindUnique.mockResolvedValueOnce({
      id: "fb_user_1",
      email: "fb@example.com",
      username: "fbuser",
      role: "USER",
      passwordHash: null,
      emailVerified: null,
      isSuspended: false,
      profile: { displayName: "FB User", avatarUrl: null },
    });
    mockAuditFindMany.mockResolvedValueOnce([
      { details: { provider: "facebook", providerAccountId: "fb_acct_123" } },
    ]);

    const secondLogin = await provisionOAuthUser("fb@example.com", "FB User", null, null, {
      emailVerified: false,
      provider: "facebook",
      providerAccountId: "fb_acct_123",
    });
    expect(secondLogin?.id).toBe("fb_user_1");

    // Different providerAccountId with unverified email is blocked
    mockUserFindUnique.mockResolvedValueOnce({
      id: "fb_user_1",
      email: "fb@example.com",
      username: "fbuser",
      role: "USER",
      passwordHash: null,
      emailVerified: null,
      isSuspended: false,
      profile: { displayName: "FB User", avatarUrl: null },
    });
    mockAuditFindMany.mockResolvedValueOnce([
      { details: { provider: "facebook", providerAccountId: "fb_acct_123" } },
    ]);

    const attackerLogin = await provisionOAuthUser("fb@example.com", "Evil", null, null, {
      emailVerified: false,
      provider: "facebook",
      providerAccountId: "fb_acct_evil",
    });
    expect(attackerLogin).toBeNull();
  });

  it("issues fresh sessionToken instead of reusing token.jti, clears stale requires2fa, and hides sessionToken from session.user", async () => {
    mockUserFindUnique.mockResolvedValue({
      role: "USER",
      username: "sami",
      email: "sami@example.com",
      isSuspended: false,
      profile: { avatarUrl: null, displayName: "سامي" },
    });
    mockSessionFindUnique.mockResolvedValue({
      isActive: true,
      expiresAt: new Date(Date.now() + 60_000),
    });

    const jwtCallback = authOptions.callbacks!.jwt!;
    const resultToken = await jwtCallback({
      token: {
        jti: "stale_jti_123",
        requires2fa: true,
        sessionToken: "stale_jti_123",
      },
      user: {
        id: "u_sami",
        email: "sami@example.com",
        name: "سامي",
        username: "sami",
        role: "USER",
      },
      account: { provider: "credentials", type: "credentials", providerAccountId: "u_sami" },
    });

    expect(resultToken.sessionToken).toBeTruthy();
    expect(resultToken.sessionToken).not.toBe("stale_jti_123");
    expect(resultToken.requires2fa).toBe(false);

    const sessionCallback = authOptions.callbacks!.session!;
    const outSession = await sessionCallback({
      session: {
        user: { id: "u_sami", username: "sami", role: "USER", name: "سامي", email: "sami@example.com" },
        expires: "2099-01-01",
      },
      token: resultToken,
      user: {} as never,
      newSession: undefined,
      trigger: "update",
    });

    expect((outSession.user as Record<string, unknown>).sessionToken).toBeUndefined();
    expect((outSession.user as Record<string, unknown>).id).toBe("u_sami");
  });

  it("extracts rightmost non-private IP in X-Forwarded-For to defeat client-header spoofing", () => {
    const req = new Request("http://localhost:3000/api/auth/register", {
      headers: {
        "x-forwarded-for": "1.1.1.1, 198.51.100.77, 10.0.0.5",
      },
    });
    expect(getClientIp(req)).toBe("198.51.100.77");
  });

  it("uses atomic Redis HSET/EXPIRE pipeline in markUserAuthStateInEdge", async () => {
    process.env.UPSTASH_REDIS_REST_URL = "https://redis.example.test";
    process.env.UPSTASH_REDIS_REST_TOKEN = "secret";
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response("{}"));

    await markUserAuthStateInEdge("u_hash", { role: "ADMIN", isSuspended: false });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0];
    expect(String(url)).toContain("/pipeline");
    const commands = JSON.parse(String((init as RequestInit).body));
    expect(commands[0][0]).toBe("HSET");
    expect(commands[0][1]).toBe("user:auth:u_hash");
    expect(commands[1][0]).toBe("EXPIRE");

    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    fetchSpy.mockRestore();
  });

  it("blocks maintenance bypass for expired ADMIN tokens and avoids /login?callbackUrl=/login redirect loop", async () => {
    process.env.UPSTASH_REDIS_REST_URL = "https://redis.example.test";
    process.env.UPSTASH_REDIS_REST_TOKEN = "secret";

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const u = String(input);
      if (u.includes("/get/platform:maintenance")) {
        return new Response(JSON.stringify({ result: JSON.stringify({ maintenanceMode: true }) }));
      }
      return new Response(JSON.stringify({ result: [] }));
    });

    mockGetToken.mockResolvedValueOnce({
      id: "admin_1",
      role: "ADMIN",
      sessionToken: "s1",
      revoked: false,
      rememberExpiresAt: Math.floor(Date.now() / 1000) - 60,
    });

    const maintReq = new NextRequest("http://localhost:3000/pricing");
    const maintRes = await middleware(maintReq);
    expect(maintRes.status).toBe(503);

    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    fetchSpy.mockRestore();

    // Authenticated user on /login?callbackUrl=/login redirects to /dashboard rather than looping to /login
    mockGetToken.mockResolvedValueOnce({
      id: "u1",
      role: "USER",
      sessionToken: "s2",
      revoked: false,
      rememberExpiresAt: Math.floor(Date.now() / 1000) + 3600,
    });
    const loopReq = new NextRequest("http://localhost:3000/login?callbackUrl=/login");
    const loopRes = await middleware(loopReq);
    expect(loopRes.status).toBe(307);
    expect(new URL(loopRes.headers.get("location")!).pathname).toBe("/dashboard");
  });

  it("redirects unauthenticated visitors in DashboardLayout SSR", async () => {
    mockGetServerAuthStatus.mockResolvedValueOnce({
      isAuthenticated: false,
      isRegistered: false,
      isAdmin: false,
      user: null,
      sessionToken: null,
    });
    await expect(DashboardLayout({ children: React.createElement("div") })).rejects.toThrow(
      "NEXT_REDIRECT:/login?callbackUrl=%2Fdashboard"
    );
  });

  it("preserves routing query params across auth tab switches while dropping verify2fa/error", () => {
    const params = new URLSearchParams("callbackUrl=%2Fcheckout&plan=pro&ref=ali&verify2fa=1&error=AccessDenied");
    const href = buildPreservedAuthHref("/register", params);
    expect(href).toContain("/register?");
    expect(href).toContain("callbackUrl=%2Fcheckout");
    expect(href).toContain("plan=pro");
    expect(href).toContain("ref=ali");
    expect(href).not.toContain("verify2fa");
    expect(href).not.toContain("error=");
  });
});
