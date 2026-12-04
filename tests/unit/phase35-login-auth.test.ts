import { describe, it, expect, beforeEach, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";

const {
  mockGetToken,
  mockCookies,
  mockRedirect,
  mockGetServerAuthStatus,
  mockOAuthFindMany,
  mockSessionUpdateMany,
  mockGetPlatformSettingsAsync,
  mockUseActiveNotifications,
} = vi.hoisted(() => ({
  mockGetToken: vi.fn(),
  mockCookies: vi.fn(),
  mockRedirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  mockGetServerAuthStatus: vi.fn(),
  mockOAuthFindMany: vi.fn(),
  mockSessionUpdateMany: vi.fn(),
  mockGetPlatformSettingsAsync: vi.fn(),
  mockUseActiveNotifications: vi.fn(),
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
    oAuthProviderConfig: {
      findMany: mockOAuthFindMany,
    },
    userSession: {
      updateMany: mockSessionUpdateMany,
    },
  },
}));

vi.mock("@/features/auth/server/session-guard", () => ({
  getServerAuthStatus: mockGetServerAuthStatus,
}));

vi.mock("@/features/notifications/hooks/useActiveNotifications", () => ({
  useActiveNotifications: mockUseActiveNotifications,
}));

import { GET as clearSessionGet } from "@/app/api/auth/clear-session/route";
import DashboardLayout from "@/app/(dashboard)/layout";
import AdminLayout from "@/app/(admin)/admin/layout";
import { sanitizeCallbackUrl } from "@/features/auth/utils/auth-ui.utils";
import {
  getActiveRuntimeOAuthConfigs,
  invalidateOAuthProviderCache,
} from "@/features/admin/services/oauth-settings.service";
import { middleware } from "@/middleware";
import { getClientIp } from "@/shared/lib/rate-limiter";
import { validateSettingsProfile } from "@/features/settings/validators/settings.validator";
import { NotificationToastContainer } from "@/features/notifications/components/NotificationToastContainer";
import { refreshSessionMetadata } from "@/features/auth/server/session.service";
import * as adminServiceModule from "@/features/admin/services/admin.service";

describe("Phase 35 Login, Session & Security Hardening Suite", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    invalidateOAuthProviderCache();
    vi.spyOn(adminServiceModule, "getPlatformSettingsAsync").mockImplementation(
      mockGetPlatformSettingsAsync
    );
    mockGetPlatformSettingsAsync.mockResolvedValue({
      allowRegistration: true,
      maintenanceMode: false,
      rateLimitMaxAttempts: 10,
    });
    mockOAuthFindMany.mockResolvedValue([]);
    mockSessionUpdateMany.mockResolvedValue({ count: 1 });
  });

  it("clear-session endpoint clears stale NextAuth/2FA cookies and redirects safely to /login", async () => {
    const req = new NextRequest(
      "https://anlinks.dev/api/auth/clear-session?callbackUrl=%2Fdashboard%2Fsettings",
      {
        headers: {
          cookie:
            "next-auth.session-token=stale1; __Secure-next-auth.session-token.0=chunk0; anlinks_oauth_2fa=pending2fa; theme=dark",
        },
      }
    );

    const res = await clearSessionGet(req);
    expect(res.status).toBe(307);
    const location = res.headers.get("location") || "";
    expect(location).toContain("/login");
    expect(location).toContain("callbackUrl=%2Fdashboard%2Fsettings");
    expect(location).toContain("error=SessionExpired");

    expect(res.cookies.get("next-auth.session-token")?.value).toBe("");
    expect(res.cookies.get("__Secure-next-auth.session-token.0")?.value).toBe("");
    expect(res.cookies.get("anlinks_oauth_2fa")?.value).toBe("");
    expect(res.cookies.get("theme")).toBeUndefined();
  });

  it("clear-session sanitizes unsafe callbackUrl values before redirecting", async () => {
    const req = new NextRequest(
      "https://anlinks.dev/api/auth/clear-session?callbackUrl=https%3A%2F%2Fevil.com%2Fphish"
    );
    const res = await clearSessionGet(req);
    const location = res.headers.get("location") || "";
    expect(location).toContain("callbackUrl=%2Fdashboard");
    expect(location).not.toContain("evil.com");
  });

  it("DashboardLayout & AdminLayout redirect via /api/auth/clear-session when a stale session cookie exists, breaking Edge/SSR loops", async () => {
    mockGetServerAuthStatus.mockResolvedValue({
      isAuthenticated: false,
      isRegistered: false,
      isAdmin: false,
      user: null,
      sessionToken: null,
    });

    mockCookies.mockResolvedValue({
      getAll: () => [{ name: "__Secure-next-auth.session-token", value: "stale-jwt" }],
    });

    await expect(
      DashboardLayout({ children: React.createElement("div") })
    ).rejects.toThrow("NEXT_REDIRECT:/api/auth/clear-session?callbackUrl=%2Fdashboard");

    await expect(
      AdminLayout({ children: React.createElement("div") })
    ).rejects.toThrow("NEXT_REDIRECT:/api/auth/clear-session?callbackUrl=%2Fadmin");

    // When no cookie exists, normal /login redirect is preserved
    mockCookies.mockResolvedValue({
      getAll: () => [{ name: "theme", value: "dark" }],
    });
    await expect(
      DashboardLayout({ children: React.createElement("div") })
    ).rejects.toThrow("NEXT_REDIRECT:/login?callbackUrl=%2Fdashboard");
  });

  it("sanitizeCallbackUrl rejects fragment auth loops (/login#...) and /api/auth/signout", () => {
    expect(sanitizeCallbackUrl("/login#step2")).toBe("/dashboard");
    expect(sanitizeCallbackUrl("/register#promo")).toBe("/dashboard");
    expect(sanitizeCallbackUrl("/api/auth/signout")).toBe("/dashboard");
    expect(sanitizeCallbackUrl("/api/auth/clear-session?callbackUrl=/admin")).toBe("/dashboard");
    expect(sanitizeCallbackUrl("/dashboard/billing?plan=PRO#plans")).toBe(
      "/dashboard/billing?plan=PRO#plans"
    );
  });

  it("preserves env-configured Apple extraConfig (teamId, keyId) in getActiveRuntimeOAuthConfigs", async () => {
    const prevId = process.env.APPLE_ID;
    const prevSecret = process.env.APPLE_SECRET;
    const prevTeam = process.env.APPLE_TEAM_ID;
    const prevKey = process.env.APPLE_KEY_ID;
    try {
      process.env.APPLE_ID = "dev.anlinks.signin";
      process.env.APPLE_SECRET = "apple-private-key";
      process.env.APPLE_TEAM_ID = "TEAM123456";
      process.env.APPLE_KEY_ID = "KEY987654";

      mockOAuthFindMany.mockResolvedValueOnce([]);
      const configs = await getActiveRuntimeOAuthConfigs();
      const apple = configs.find((c) => c.provider === "apple");
      expect(apple).toBeDefined();
      expect(apple?.extraConfig).toEqual({
        teamId: "TEAM123456",
        keyId: "KEY987654",
      });
    } finally {
      process.env.APPLE_ID = prevId;
      process.env.APPLE_SECRET = prevSecret;
      process.env.APPLE_TEAM_ID = prevTeam;
      process.env.APPLE_KEY_ID = prevKey;
    }
  });

  it("middleware passes explicit secureCookie boolean to getToken and bypasses maintenance on /api/auth/clear-session", async () => {
    mockGetToken.mockResolvedValueOnce(null);
    const dashReq = new NextRequest("http://localhost:3000/dashboard");
    await middleware(dashReq);
    expect(mockGetToken).toHaveBeenCalledWith(
      expect.objectContaining({
        secureCookie: expect.any(Boolean),
      })
    );

    mockGetPlatformSettingsAsync.mockResolvedValueOnce({
      allowRegistration: true,
      maintenanceMode: true,
      rateLimitMaxAttempts: 10,
    });
    const clearReq = new NextRequest("http://localhost:3000/api/auth/clear-session");
    const clearRes = await middleware(clearReq);
    expect(clearRes.status).not.toBe(307);
    expect(clearRes.headers.get("location")).toBeNull();
  });

  it("rate-limiter ignores x-real-ip, rejects 169.254/link-local & invalid IPs in production", () => {
    const prevEnv = process.env.NODE_ENV;
    const prevTrust = process.env.TRUST_PROXY_HEADERS;
    try {
      (process.env as Record<string, string | undefined>).NODE_ENV = "production";
      process.env.TRUST_PROXY_HEADERS = "true";

      const onlyXRealIp = new Request("https://anlinks.dev/api/test", {
        headers: { "x-real-ip": "203.0.113.9" },
      });
      expect(getClientIp(onlyXRealIp)).toBe("127.0.0.1");

      const linkLocalAndBad = new Request("https://anlinks.dev/api/test", {
        headers: { "x-forwarded-for": "198.51.100.77, 169.254.169.254, 1.2.3.4.5" },
      });
      expect(getClientIp(linkLocalAndBad)).toBe("198.51.100.77");

      const strictUla = new Request("https://anlinks.dev/api/test", {
        headers: { "x-forwarded-for": "2001:4860:4860::8888, fc00::1" },
      });
      expect(getClientIp(strictUla)).toBe("2001:4860:4860::8888");
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = prevEnv;
      process.env.TRUST_PROXY_HEADERS = prevTrust;
    }
  });

  it("validateSettingsProfile enforces string types and bounded pixel IDs while allowing blank strings", () => {
    const base = {
      displayName: "Ammar",
      email: "ammar@example.com",
      username: "ammar",
    };

    expect(
      validateSettingsProfile({
        ...base,
        bio: { bad: true } as unknown as string,
      }).valid
    ).toBe(false);

    expect(
      validateSettingsProfile({
        ...base,
        metaPixelId: "a".repeat(45),
      }).valid
    ).toBe(false);

    expect(
      validateSettingsProfile({
        ...base,
        metaPixelId: "   ",
        googleAnalyticsId: "G-12345ABC",
      }).valid
    ).toBe(true);
  });

  it("NotificationToastContainer groups notifications into distinct position containers and applies bgColor", () => {
    mockUseActiveNotifications.mockReturnValue({
      notifications: [
        {
          id: "n1",
          title: "Top Right Alert",
          message: "Msg 1",
          type: "ANNOUNCEMENT",
          color: "#abcdef",
          bgColor: "#112233",
          position: "TOP_RIGHT",
          priority: 1,
          autoDismissSeconds: null,
        },
        {
          id: "n2",
          title: "Bottom Left Alert",
          message: "Msg 2",
          type: "SUCCESS",
          color: "#10b981",
          position: "BOTTOM_LEFT",
          priority: 0,
          autoDismissSeconds: null,
        },
      ],
      dismiss: vi.fn(),
      handleClickAction: vi.fn(),
    });

    const html = renderToStaticMarkup(React.createElement(NotificationToastContainer));
    expect(html).toContain("Top Right Alert");
    expect(html).toContain("Bottom Left Alert");
    expect(html).toContain("sm:right-6");
    expect(html).toContain("sm:left-6");
    expect(html).toContain("background-color:#112233");
  });

  it("refreshSessionMetadata preserves browser/os/deviceType when User-Agent is absent", async () => {
    await refreshSessionMetadata("sess_tok_123", "198.51.100.12", null);
    expect(mockSessionUpdateMany).toHaveBeenCalledTimes(1);
    const callArg = mockSessionUpdateMany.mock.calls[0][0];
    expect(callArg.data).toMatchObject({ ipAddress: "198.51.100.12" });
    expect(callArg.data).not.toHaveProperty("browser");
    expect(callArg.data).not.toHaveProperty("os");
    expect(callArg.data).not.toHaveProperty("deviceType");
    expect(callArg.data).not.toHaveProperty("userAgent");
  });
});
