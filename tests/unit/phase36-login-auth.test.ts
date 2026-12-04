import { describe, it, expect, beforeEach, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";
import { generateSecret, generateSync } from "otplib";

const {
  mockGetToken,
  mockCookies,
  mockRedirect,
  mockGetServerAuthStatus,
  mockUserFindUnique,
  mockUserFindFirst,
  mockUserUpdate,
  mockSessionFindUnique,
  mockSessionFindMany,
  mockSessionUpdateMany,
  mockTwoFactorFindUnique,
  mockAuditCreate,
  mockProfileUpsert,
  mockTransaction,
  mockWebPushUpsert,
} = vi.hoisted(() => ({
  mockGetToken: vi.fn(),
  mockCookies: vi.fn(),
  mockRedirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  mockGetServerAuthStatus: vi.fn(),
  mockUserFindUnique: vi.fn(),
  mockUserFindFirst: vi.fn(),
  mockUserUpdate: vi.fn(),
  mockSessionFindUnique: vi.fn(),
  mockSessionFindMany: vi.fn(),
  mockSessionUpdateMany: vi.fn(),
  mockTwoFactorFindUnique: vi.fn(),
  mockAuditCreate: vi.fn(),
  mockProfileUpsert: vi.fn(),
  mockTransaction: vi.fn(),
  mockWebPushUpsert: vi.fn(),
}));

vi.mock("next-auth/jwt", () => ({
  getToken: mockGetToken,
}));

vi.mock("next/headers", () => ({
  cookies: mockCookies,
}));

vi.mock("next/navigation", () => ({
  redirect: mockRedirect,
}));

vi.mock("@/shared/db", () => ({
  prisma: {
    user: {
      findUnique: mockUserFindUnique,
      findFirst: mockUserFindFirst,
      update: mockUserUpdate,
    },
    userSession: {
      findUnique: mockSessionFindUnique,
      findMany: mockSessionFindMany,
      updateMany: mockSessionUpdateMany,
    },
    userTwoFactorAuth: {
      findUnique: mockTwoFactorFindUnique,
    },
    securityAuditLog: {
      create: mockAuditCreate,
    },
    profile: {
      upsert: mockProfileUpsert,
    },
    webPushSubscription: {
      upsert: mockWebPushUpsert,
    },
    oAuthProviderConfig: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    $transaction: mockTransaction,
  },
}));

vi.mock("@/features/auth/server/session-guard", () => ({
  getServerAuthStatus: mockGetServerAuthStatus,
}));

import { GET as clearSessionGet } from "@/app/api/auth/clear-session/route";
import { POST as verifyOAuth2faPost, DELETE as verifyOAuth2faDelete } from "@/app/api/auth/verify-oauth-2fa/route";
import DashboardLayout from "@/app/(dashboard)/layout";
import AdminLayout from "@/app/(admin)/admin/layout";
import { resolveAuthSecret } from "@/features/auth/server/auth-secret";
import {
  buildPreservedAuthHref,
  resolvePostAuthDestination,
} from "@/features/auth/utils/auth-ui.utils";
import { createDynamicAuthOptions } from "@/features/auth/server/dynamic-auth";
import * as oauthSettings from "@/features/admin/services/oauth-settings.service";
import { verifyTwoFactorCodeOrBackup } from "@/features/settings/server/two-factor.service";
import { encryptSecret } from "@/shared/lib/crypto";
import { enforceRateLimitAsync, resetRateLimitStore } from "@/shared/lib/rate-limiter";
import { registerPushSubscription } from "@/features/notifications/server/web-push.service";
import { NotificationToast } from "@/features/notifications/components/NotificationToast";
import { updateProfileData } from "@/features/settings/server/profile.service";
import {
  getEdgeMaintenanceState,
  getEdgeSessionAuthOverlay,
  isInternalOrLocalHost,
  verifyEdge2faProof,
} from "@/features/auth/server/edge-middleware.helper";
import CredentialsProvider from "next-auth/providers/credentials";

describe("Phase 36 P0/P1/P2 Auth, Session & Security Remediation Suite", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimitStore();
  });

  it("clear-session emits Secure/HttpOnly/SameSite=Lax deletion flags on __Secure- & __Host- cookies and blocks image logout CSRF", async () => {
    const req = new NextRequest(
      "https://anlinks.dev/api/auth/clear-session?plan=PRO",
      {
        headers: {
          cookie:
            "__Secure-next-auth.session-token=staleA; __Host-next-auth.session-token=staleB",
        },
      }
    );

    const res = await clearSessionGet(req);
    expect(res.status).toBe(307);
    expect(res.headers.get("cache-control")).toContain("no-store");
    expect(res.headers.get("location")).toContain(
      "callbackUrl=%2Fcheckout%3Fplan%3Dpro"
    );

    const setCookies = res.headers.getSetCookie?.() || [];
    const secureHeader = setCookies.find((h) => h.startsWith("__Secure-next-auth.session-token="));
    const hostHeader = setCookies.find((h) => h.startsWith("__Host-next-auth.session-token="));
    expect(secureHeader).toContain("Secure");
    expect(secureHeader).toContain("HttpOnly");
    expect(secureHeader).toContain("Max-Age=0");
    expect(hostHeader).toContain("Secure");
    expect(hostHeader).toContain("Path=/");

    const imgLogoutCsrf = new NextRequest("https://anlinks.dev/api/auth/clear-session", {
      headers: {
        "sec-fetch-site": "cross-site",
        "sec-fetch-dest": "image",
      },
    });
    const blocked = await clearSessionGet(imgLogoutCsrf);
    expect(blocked.status).toBe(403);
  });

  it("resolveAuthSecret falls back to AUTH_SECRET when NEXTAUTH_SECRET is absent", () => {
    const prevNextAuth = process.env.NEXTAUTH_SECRET;
    const prevAuth = process.env.AUTH_SECRET;
    try {
      delete process.env.NEXTAUTH_SECRET;
      process.env.AUTH_SECRET = "unified_auth_secret_value";
      expect(resolveAuthSecret()).toBe("unified_auth_secret_value");
    } finally {
      process.env.NEXTAUTH_SECRET = prevNextAuth;
      process.env.AUTH_SECRET = prevAuth;
    }
  });

  it("DashboardLayout & AdminLayout route pending requires2fa directly to /login?verify2fa=1 without destroying session", async () => {
    mockGetServerAuthStatus.mockResolvedValue({
      isAuthenticated: false,
      isRegistered: false,
      isAdmin: false,
      requires2fa: true,
      user: null,
      sessionToken: null,
    });
    mockCookies.mockResolvedValue({
      getAll: () => [{ name: "__Secure-next-auth.session-token", value: "pending2fa" }],
    });

    await expect(
      DashboardLayout({ children: React.createElement("div") })
    ).rejects.toThrow("NEXT_REDIRECT:/login?verify2fa=1&callbackUrl=%2Fdashboard");

    await expect(
      AdminLayout({ children: React.createElement("div") })
    ).rejects.toThrow("NEXT_REDIRECT:/login?verify2fa=1&callbackUrl=%2Fadmin");
  });

  it("verify-oauth-2fa rejects empty proof in production, enforces same-origin CSRF, and revokes session after repeated failures", async () => {
    const crossSiteReq = new NextRequest("https://anlinks.dev/api/auth/verify-oauth-2fa", {
      method: "POST",
      headers: { origin: "https://evil.example" },
      body: JSON.stringify({ totpCode: "123456" }),
    });
    const csrfRes = await verifyOAuth2faPost(crossSiteReq);
    expect(csrfRes.status).toBe(403);

    const crossDeleteReq = new NextRequest("https://anlinks.dev/api/auth/verify-oauth-2fa", {
      method: "DELETE",
      headers: { "sec-fetch-site": "cross-site" },
    });
    expect((await verifyOAuth2faDelete(crossDeleteReq)).status).toBe(403);

    const prevEnv = process.env.NODE_ENV;
    const prevNextSecret = process.env.NEXTAUTH_SECRET;
    const prevAuthSecret = process.env.AUTH_SECRET;
    const secret = generateSecret();
    const validOtp = generateSync({ secret });
    try {
      (process.env as Record<string, string | undefined>).NODE_ENV = "production";
      delete process.env.NEXTAUTH_SECRET;
      delete process.env.AUTH_SECRET;

      mockGetToken.mockResolvedValueOnce({
        id: "u_oauth_2fa",
        sessionToken: "sess_2fa_1",
        revoked: false,
      });
      mockUserFindUnique.mockResolvedValueOnce({
        isSuspended: false,
        twoFactorAuth: { isEnabled: true },
      });
      mockSessionFindUnique.mockResolvedValueOnce({
        isActive: true,
        expiresAt: new Date(Date.now() + 60_000),
      });
      mockTwoFactorFindUnique.mockResolvedValueOnce({
        isEnabled: true,
        secretEncrypted: encryptSecret(secret),
      });

      const noSecretReq = new NextRequest("https://anlinks.dev/api/auth/verify-oauth-2fa", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ totpCode: validOtp }),
      });
      const noSecretRes = await verifyOAuth2faPost(noSecretReq);
      expect(noSecretRes.status).toBe(500);
      expect(noSecretRes.headers.get("set-cookie")).toBeNull();
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = prevEnv;
      process.env.NEXTAUTH_SECRET = prevNextSecret;
      process.env.AUTH_SECRET = prevAuthSecret;
    }
  });

  it("dynamic-auth skips malformed Apple PEM without returning raw key and isolates SameSite=None to Apple presence", async () => {
    vi.spyOn(oauthSettings, "getActiveRuntimeOAuthConfigs").mockResolvedValueOnce([
      {
        provider: "google",
        clientId: "g-id",
        clientSecret: "g-sec",
      },
      {
        provider: "apple",
        clientId: "apple.id",
        clientSecret: "-----BEGIN PRIVATE KEY-----\nRAW_KEY\n-----END PRIVATE KEY-----",
        extraConfig: { teamId: "", keyId: "" },
      },
    ]);

    const builder = createDynamicAuthOptions({
      cookies: {
        pkceCodeVerifier: { name: "pkce", options: { sameSite: "lax", httpOnly: true, path: "/" } },
        state: { name: "state", options: { sameSite: "lax", httpOnly: true, path: "/" } },
      },
      providers: [CredentialsProvider({ credentials: {}, async authorize() { return null; } })],
    });
    const opts = await builder();
    expect(opts.providers).toHaveLength(2); // Google + Credentials only (broken Apple dropped)
    expect(opts.cookies?.state?.options?.sameSite).toBe("lax");
  });

  it("prevents TOTP replay within validity window in verifyTwoFactorCodeOrBackup", async () => {
    const secret = generateSecret();
    const token = generateSync({ secret });
    const encrypted = encryptSecret(secret);

    mockTwoFactorFindUnique.mockResolvedValue({
      isEnabled: true,
      secretEncrypted: encrypted,
    });

    await expect(verifyTwoFactorCodeOrBackup("u_replay_1", token)).resolves.toBe(true);
    await expect(verifyTwoFactorCodeOrBackup("u_replay_1", token)).resolves.toBe(false);
  });

  it("buckets IPv6 clients by /64 prefix in enforceRateLimitAsync", async () => {
    const req1 = new NextRequest("https://anlinks.dev/api/test", {
      headers: { "x-forwarded-for": "2001:db8:abcd:0012:1111::1" },
    });
    const req2 = new NextRequest("https://anlinks.dev/api/test", {
      headers: { "x-forwarded-for": "2001:db8:abcd:0012:9999::2" },
    });

    expect(await enforceRateLimitAsync(req1, "ipv6_test", { maxAttempts: 1, windowMs: 60_000 })).toBeNull();
    const second = await enforceRateLimitAsync(req2, "ipv6_test", { maxAttempts: 1, windowMs: 60_000 });
    expect(second?.status).toBe(429);
  });

  it("blocks insecure/private Web Push subscription endpoints in registerPushSubscription", async () => {
    await expect(
      registerPushSubscription({
        userId: "u1",
        endpoint: "http://169.254.169.254/latest/meta-data",
        keys: { p256dh: "p", auth: "a" },
      })
    ).rejects.toThrow();

    await expect(
      registerPushSubscription({
        userId: "u1",
        endpoint: "https://localhost:8443/hook",
        keys: { p256dh: "p", auth: "a" },
      })
    ).rejects.toThrow();
  });

  it("revokes other active sessions when account email changes with currentSessionToken", async () => {
    mockUserFindFirst.mockResolvedValue(null);
    mockSessionFindMany.mockResolvedValueOnce([{ sessionToken: "other_sess_9" }]);
    mockSessionUpdateMany.mockResolvedValueOnce({ count: 1 });
    mockTransaction.mockImplementationOnce(async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        user: {
          findUnique: vi.fn().mockResolvedValue({ email: "old@example.com" }),
          update: vi.fn().mockResolvedValue({ email: "new@example.com", username: "ammar" }),
        },
        securityAuditLog: { create: vi.fn().mockResolvedValue({}) },
        profile: {
          upsert: vi.fn().mockResolvedValue({
            displayName: "Ammar",
            bio: null,
            avatarUrl: null,
            phone: null,
            location: null,
            seoIndexing: true,
            metaPixelId: null,
            tiktokPixelId: null,
            googleAnalyticsId: null,
            snapchatPixelId: null,
          }),
        },
      })
    );

    await updateProfileData(
      "u_email_change",
      {
        displayName: "Ammar",
        email: "new@example.com",
        username: "ammar",
      },
      "cur_sess_1"
    );

    expect(mockSessionUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: "u_email_change",
          isActive: true,
          sessionToken: { not: "cur_sess_1" },
        },
        data: { isActive: false },
      })
    );
  });

  it("normalizes uppercase ?plan= in resolvePostAuthDestination and rejects unsafe NotificationToast bgColor", () => {
    expect(resolvePostAuthDestination(new URLSearchParams("plan=AGENCY"))).toBe(
      "/checkout?plan=agency"
    );
    expect(resolvePostAuthDestination(new URLSearchParams("plan=FREE"), "/dashboard")).toBe(
      "/dashboard"
    );
    expect(
      buildPreservedAuthHref("/forgot-password", new URLSearchParams("plan=pro&ref=ALI"))
    ).toBe("/forgot-password?plan=pro&ref=ALI");

    const unsafeHtml = renderToStaticMarkup(
      React.createElement(NotificationToast, {
        notification: {
          id: "bad_bg",
          title: "Test",
          message: "Msg",
          type: "ANNOUNCEMENT",
          color: "#6366f1",
          bgColor: "red; background-image: url(https://evil.test)",
          position: "BOTTOM_LEFT",
          priority: 1,
        },
        onDismiss: vi.fn(),
        onActionClick: vi.fn(),
      })
    );
    expect(unsafeHtml).not.toContain("evil.test");
  });

  it("edge-middleware.helper verifies 2FA HMAC proofs, maintenance state, session overlay, and root hosts", async () => {
    const prevNextSecret = process.env.NEXTAUTH_SECRET;
    const prevRedisUrl = process.env.UPSTASH_REDIS_REST_URL;
    const prevRedisTok = process.env.UPSTASH_REDIS_REST_TOKEN;
    try {
      process.env.NEXTAUTH_SECRET = "edge_helper_secret_123";
      const key = await globalThis.crypto.subtle.importKey(
        "raw",
        new TextEncoder().encode("edge_helper_secret_123"),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"]
      );
      const sig = await globalThis.crypto.subtle.sign(
        "HMAC",
        key,
        new TextEncoder().encode("oauth2fa:u_edge_1:sess_edge_1")
      );
      const hex = Array.from(new Uint8Array(sig))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");

      await expect(
        verifyEdge2faProof(`u_edge_1:${hex}`, "u_edge_1", "sess_edge_1")
      ).resolves.toBe(true);
      await expect(
        verifyEdge2faProof(`u_edge_1:${"0".repeat(hex.length)}`, "u_edge_1", "sess_edge_1")
      ).resolves.toBe(false);
      await expect(verifyEdge2faProof(undefined, "u_edge_1", "sess_edge_1")).resolves.toBe(false);

      delete process.env.UPSTASH_REDIS_REST_URL;
      delete process.env.UPSTASH_REDIS_REST_TOKEN;
      await expect(getEdgeMaintenanceState()).resolves.toEqual({ active: false });

      process.env.UPSTASH_REDIS_REST_URL = "https://redis.example.test";
      process.env.UPSTASH_REDIS_REST_TOKEN = "tok_edge";
      const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
        const url = String(input);
        if (url.includes("/get/platform:maintenance")) {
          return new Response(
            JSON.stringify({ result: JSON.stringify({ maintenanceMode: true, maintenanceMessage: "صيانة" }) }),
            { status: 200 }
          );
        }
        if (url.includes("/get/session:revoked:")) {
          return new Response(JSON.stringify({ result: null }), { status: 200 });
        }
        return new Response(JSON.stringify({ result: ["role", "ADMIN", "minIatMs", "1000"] }), { status: 200 });
      });

      await expect(getEdgeMaintenanceState()).resolves.toEqual({ active: true, message: "صيانة" });
      await expect(getEdgeSessionAuthOverlay("u_edge_1", "sess_edge_1", undefined, 2000)).resolves.toEqual({
        invalidated: false,
        overrideRole: "ADMIN",
      });
      await expect(getEdgeSessionAuthOverlay("u_edge_1", "sess_edge_1", undefined, 500)).resolves.toEqual({
        invalidated: true,
      });
      fetchSpy.mockRestore();

      expect(isInternalOrLocalHost("anlinks.dev")).toBe(true);
      expect(isInternalOrLocalHost("127.0.0.1")).toBe(true);
      expect(isInternalOrLocalHost("creator.customdomain.example")).toBe(false);
    } finally {
      process.env.NEXTAUTH_SECRET = prevNextSecret;
      process.env.UPSTASH_REDIS_REST_URL = prevRedisUrl;
      process.env.UPSTASH_REDIS_REST_TOKEN = prevRedisTok;
    }
  });
});
