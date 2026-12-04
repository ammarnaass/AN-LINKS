import { describe, it, expect, beforeEach, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const {
  mockFindUniqueTwoFactor,
  mockFindUniqueUser,
  mockCreateUser,
  mockGetServerAuthStatus,
  mockRedirect,
  mockUseSession,
  mockVerifyAndResetPassword,
} = vi.hoisted(() => ({
  mockFindUniqueTwoFactor: vi.fn(),
  mockFindUniqueUser: vi.fn(),
  mockCreateUser: vi.fn(),
  mockGetServerAuthStatus: vi.fn(),
  mockRedirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  mockUseSession: vi.fn(),
  mockVerifyAndResetPassword: vi.fn(),
}));

vi.mock("@/shared/db", () => ({
  prisma: {
    userTwoFactorAuth: { findUnique: mockFindUniqueTwoFactor },
    user: { findUnique: mockFindUniqueUser, create: mockCreateUser },
    securityAuditLog: { create: vi.fn().mockResolvedValue({}) },
    userSession: { updateMany: vi.fn().mockResolvedValue({ count: 0 }) },
  },
}));

vi.mock("next/navigation", () => ({
  redirect: mockRedirect,
}));

vi.mock("next-auth/react", () => ({
  useSession: mockUseSession,
}));

vi.mock("@/features/auth/server/session-guard", () => ({
  getServerAuthStatus: mockGetServerAuthStatus,
}));

vi.mock("@/features/affiliate/server/affiliate.service", () => ({
  recordReferralAttribution: vi.fn(),
}));

vi.mock("@/features/auth/services/password-reset.service", () => ({
  verifyAndResetPassword: mockVerifyAndResetPassword,
}));

import { verifyTwoFactorCodeOrBackup } from "@/features/settings/server/two-factor.service";
import { validateRegistrationInput } from "@/features/auth/validators/auth.validator";
import { provisionOAuthUser } from "@/features/auth/server/oauth-provision.service";
import { getClientIp } from "@/shared/lib/rate-limiter";
import {
  sanitizeCallbackUrl,
  translateAuthErrorCode,
} from "@/features/auth/utils/auth-ui.utils";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { DELETE as cancelOAuth2faDelete } from "@/app/api/auth/verify-oauth-2fa/route";
import { POST as resetPasswordPost } from "@/app/api/auth/reset-password/route";
import AdminLayout from "@/app/(admin)/admin/layout";
import { OAUTH_2FA_COOKIE } from "@/features/auth/server/auth-constants";

describe("Phase 31 Login & Authentication Hardening Suite", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fails closed in verifyTwoFactorCodeOrBackup when 2FA record is missing or disabled", async () => {
    mockFindUniqueTwoFactor.mockResolvedValueOnce(null);
    await expect(verifyTwoFactorCodeOrBackup("u1", "123456")).resolves.toBe(false);

    mockFindUniqueTwoFactor.mockResolvedValueOnce({
      userId: "u1",
      isEnabled: false,
      secret: "JBSWY3DPEHPK3PXP",
      backupCodes: [],
    });
    await expect(verifyTwoFactorCodeOrBackup("u1", "123456")).resolves.toBe(false);
  });

  it("rejects empty username, oversized password, and oversized displayName in validateRegistrationInput", () => {
    const emptyUser = validateRegistrationInput({
      email: "user@example.com",
      password: "Password123!",
      username: "   ",
      displayName: "مستخدم",
    });
    expect(emptyUser.valid).toBe(false);
    expect(emptyUser.errors).toContain("اسم المستخدم مطلوب");

    const longPass = validateRegistrationInput({
      email: "user@example.com",
      password: "A".repeat(129),
      username: "valid_user",
      displayName: "مستخدم",
    });
    expect(longPass.valid).toBe(false);

    const longName = validateRegistrationInput({
      email: "user@example.com",
      password: "Password123!",
      username: "valid_user",
      displayName: "أ".repeat(65),
    });
    expect(longName.valid).toBe(false);
  });

  it("blocks OAuth auto-linking into existing password or ADMIN accounts when email is unverified", async () => {
    mockFindUniqueUser.mockResolvedValueOnce({
      id: "u_pw",
      email: "owner@example.com",
      username: "owner",
      role: "USER",
      passwordHash: "$2b$10$hash",
      isSuspended: false,
      profile: null,
    });

    const unverifiedRes = await provisionOAuthUser(
      "owner@example.com",
      "Attacker",
      null,
      null,
      { emailVerified: false, provider: "google" }
    );
    expect(unverifiedRes).toBeNull();

    mockFindUniqueUser.mockResolvedValueOnce({
      id: "u_admin",
      email: "admin@example.com",
      username: "admin",
      role: "ADMIN",
      passwordHash: null,
      isSuspended: false,
      profile: null,
    });

    const facebookAdminRes = await provisionOAuthUser(
      "admin@example.com",
      "Facebook User",
      null,
      null,
      { emailVerified: false, provider: "facebook" }
    );
    expect(facebookAdminRes).toBeNull();
  });

  it("ignores spoofable cf-connecting-ip/x-forwarded-for on Vercel and trusts x-vercel-forwarded-for", () => {
    const prevVercel = process.env.VERCEL;
    process.env.VERCEL = "1";
    try {
      const req = new Request("http://localhost:3000/api/auth/register", {
        headers: {
          "cf-connecting-ip": "1.2.3.4",
          "x-forwarded-for": "5.6.7.8",
          "x-vercel-forwarded-for": "198.51.100.77, 10.0.0.1",
        },
      });
      expect(getClientIp(req)).toBe("198.51.100.77");
    } finally {
      if (prevVercel === undefined) delete process.env.VERCEL;
      else process.env.VERCEL = prevVercel;
    }
  });

  it("sanitizes callbackUrl against open redirects and self-loops", () => {
    expect(sanitizeCallbackUrl("https://evil.com/phish")).toBe("/dashboard");
    expect(sanitizeCallbackUrl("//evil.com")).toBe("/dashboard");
    expect(sanitizeCallbackUrl("/login?next=/admin")).toBe("/dashboard");
    expect(sanitizeCallbackUrl("/register")).toBe("/dashboard");
    expect(sanitizeCallbackUrl("/dashboard/analytics?range=7d")).toBe(
      "/dashboard/analytics?range=7d"
    );
  });

  it("translates NextAuth error codes safely without reflecting arbitrary input", () => {
    expect(translateAuthErrorCode("CredentialsSignin")).toContain("غير صحيحة");
    expect(translateAuthErrorCode("OAuthAccountNotLinked")).toContain("مسجل مسبقاً");
    expect(translateAuthErrorCode("SessionExpired")).toContain("انتهت صلاحية");
    expect(translateAuthErrorCode("<script>alert(1)</script>")).not.toContain("<script>");
  });

  it("never authenticates useCurrentUser from spoofed localStorage when NextAuth session is unauthenticated", () => {
    const fakeStorage = {
      getItem: vi.fn(() => JSON.stringify({ id: "fake", username: "admin", role: "ADMIN" })),
      removeItem: vi.fn(),
    };
    vi.stubGlobal("window", { localStorage: fakeStorage });
    vi.stubGlobal("localStorage", fakeStorage);
    mockUseSession.mockReturnValue({ data: null, status: "unauthenticated" });

    let captured: ReturnType<typeof useCurrentUser> | undefined;
    function Probe() {
      captured = useCurrentUser();
      return React.createElement(
        "span",
        {
          "data-auth": String(captured.isAuthenticated),
          "data-admin": String(captured.isAdmin),
          "data-user": captured.user ? "present" : "null",
        },
        "probe"
      );
    }

    const html = renderToStaticMarkup(React.createElement(Probe));
    expect(html).toContain('data-auth="false"');
    expect(html).toContain('data-admin="false"');
    expect(html).toContain('data-user="null"');
    vi.unstubAllGlobals();
  });

  it("clears OAUTH_2FA_COOKIE on DELETE /api/auth/verify-oauth-2fa", async () => {
    const req = new Request("http://localhost:3000/api/auth/verify-oauth-2fa", {
      method: "DELETE",
    });
    const res = await cancelOAuth2faDelete(req as never);
    expect(res.status).toBe(200);
    const setCookie = res.headers.get("set-cookie") || "";
    expect(setCookie).toContain(OAUTH_2FA_COOKIE);
    expect(setCookie).toContain("Max-Age=0");
  });

  it("rejects malformed JSON safely in POST /api/auth/reset-password", async () => {
    const req = new Request("http://localhost:3000/api/auth/reset-password", {
      method: "POST",
      body: "{bad json",
    });
    const res = await resetPasswordPost(req as never);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.success).toBe(false);
  });

  it("enforces server-side authentication and ADMIN role in AdminLayout", async () => {
    mockGetServerAuthStatus.mockResolvedValueOnce({
      isAuthenticated: false,
      isRegistered: false,
      isAdmin: false,
      user: null,
      sessionToken: null,
    });
    await expect(AdminLayout({ children: React.createElement("div") })).rejects.toThrow(
      "NEXT_REDIRECT:/login?callbackUrl=%2Fadmin"
    );

    mockGetServerAuthStatus.mockResolvedValueOnce({
      isAuthenticated: true,
      isRegistered: true,
      isAdmin: false,
      user: { id: "u1", username: "creator", role: "USER" },
      sessionToken: "tok1",
    });
    await expect(AdminLayout({ children: React.createElement("div") })).rejects.toThrow(
      "NEXT_REDIRECT:/dashboard"
    );

    mockGetServerAuthStatus.mockResolvedValueOnce({
      isAuthenticated: true,
      isRegistered: true,
      isAdmin: true,
      user: { id: "a1", username: "admin", role: "ADMIN" },
      sessionToken: "tok_admin",
    });
    const out = await AdminLayout({ children: React.createElement("span", null, "ok") });
    expect(out).toBeDefined();
  });
});
