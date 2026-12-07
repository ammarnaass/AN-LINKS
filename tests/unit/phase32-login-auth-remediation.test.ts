import { describe, it, expect, beforeEach, vi } from "vitest";
import React from "react";
import { NextRequest } from "next/server";
import { renderToStaticMarkup } from "react-dom/server";

const {
  mockGetToken,
  mockUserFindUnique,
  mockUserDelete,
  mockTwoFactorFindUnique,
  mockResetFindFirst,
  mockResetDeleteMany,
  mockUserUpdate,
  mockSessionUpdateMany,
  mockSessionFindMany,
  mockAuditCreate,
  mockGetPlatformSettingsAsync,
  mockTransaction,
} = vi.hoisted(() => ({
  mockGetToken: vi.fn(),
  mockUserFindUnique: vi.fn(),
  mockUserDelete: vi.fn(),
  mockTwoFactorFindUnique: vi.fn(),
  mockResetFindFirst: vi.fn(),
  mockResetDeleteMany: vi.fn(),
  mockUserUpdate: vi.fn(),
  mockSessionUpdateMany: vi.fn(),
  mockSessionFindMany: vi.fn(),
  mockAuditCreate: vi.fn(),
  mockGetPlatformSettingsAsync: vi.fn(),
  mockTransaction: vi.fn(),
}));

vi.mock("next-auth/jwt", () => ({
  getToken: mockGetToken,
}));

vi.mock("next-auth/react", () => ({
  getProviders: vi.fn().mockResolvedValue({}),
  signIn: vi.fn(),
}));

vi.mock("@/shared/db", () => ({
  prisma: {
    user: { findUnique: mockUserFindUnique, delete: mockUserDelete, update: mockUserUpdate },
    userTwoFactorAuth: { findUnique: mockTwoFactorFindUnique },
    passwordResetToken: { findFirst: mockResetFindFirst, deleteMany: mockResetDeleteMany },
    userSession: { updateMany: mockSessionUpdateMany, findMany: mockSessionFindMany },
    securityAuditLog: { create: mockAuditCreate },
    consultationService: { findMany: vi.fn().mockResolvedValue([]) },
    appointmentBooking: { deleteMany: vi.fn().mockResolvedValue({ count: 0 }) },
    $transaction: mockTransaction,
  },
}));

vi.mock("@/features/admin/services/admin.defaults", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/features/admin/services/admin.defaults")>();
  return actual;
});

import { middleware } from "@/middleware";
import { setupTwoFactor } from "@/features/settings/server/two-factor.service";
import { revokeAllOtherSessions } from "@/features/auth/server/session.service";
import { provisionOAuthUser } from "@/features/auth/server/oauth-provision.service";
import { verifyAndResetPassword } from "@/features/auth/services/password-reset.service";
import { validatePasswordChange } from "@/features/settings/validators/settings.validator";
import { executeAccountDeletion } from "@/features/admin/services/admin.service";
import { SocialOAuthButtons } from "@/features/auth/components/GoogleAuthButton";
import * as adminServiceModule from "@/features/admin/services/admin.service";

describe("Phase 32 Post-Audit Remediation Suite", () => {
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
  });

  it("evaluates rememberExpiresAt in seconds (P0 fix) rather than milliseconds in Edge middleware", async () => {
    const futureSec = Math.floor(Date.now() / 1000) + 3600;
    mockGetToken.mockResolvedValueOnce({
      id: "u1",
      role: "USER",
      sessionToken: "sess_live",
      revoked: false,
      rememberExpiresAt: futureSec,
    });

    const okReq = new NextRequest("http://localhost:3000/dashboard");
    const okRes = await middleware(okReq);
    expect(okRes.status).toBe(200);

    const expiredSec = Math.floor(Date.now() / 1000) - 60;
    mockGetToken.mockResolvedValueOnce({
      id: "u1",
      role: "USER",
      sessionToken: "sess_expired",
      revoked: false,
      rememberExpiresAt: expiredSec,
    });

    const expiredReq = new NextRequest("http://localhost:3000/dashboard");
    const expiredRes = await middleware(expiredReq);
    expect(expiredRes.status).toBe(307);
    expect(expiredRes.headers.get("location")).toContain("/login");
  });

  it("revokes only other active session tokens without setting minIatMs against current session", async () => {
    mockSessionFindMany.mockResolvedValueOnce([{ sessionToken: "other_1" }]);
    mockSessionUpdateMany.mockResolvedValueOnce({ count: 1 });
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}"));
    process.env.UPSTASH_REDIS_REST_URL = "https://redis.example.test";
    process.env.UPSTASH_REDIS_REST_TOKEN = "tok";

    const count = await revokeAllOtherSessions("u1", "current_tok");
    expect(count).toBe(1);
    const urls = fetchSpy.mock.calls.map((c) => String(c[0]));
    expect(urls.some((u) => u.includes("session:revoked:other_1"))).toBe(true);
    expect(urls.some((u) => u.includes("user:auth:"))).toBe(false);

    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    fetchSpy.mockRestore();
  });

  it("prevents setupTwoFactor from disabling already-enabled 2FA without verification", async () => {
    mockUserFindUnique.mockResolvedValueOnce({ username: "creator" });
    mockTwoFactorFindUnique.mockResolvedValueOnce({ isEnabled: true });

    await expect(setupTwoFactor("u1")).rejects.toThrow("مفعّلة بالفعل");
  });

  it("blocks OAuth auto-registration when allowRegistration is false and blocks linking pre-existing unverified password account", async () => {
    mockUserFindUnique.mockResolvedValueOnce({
      id: "u_prehijack",
      email: "victim@example.com",
      username: "victim",
      role: "USER",
      passwordHash: "$2b$10$hash",
      emailVerified: null,
      isSuspended: false,
      profile: null,
    });

    const hijackBlocked = await provisionOAuthUser(
      "victim@example.com",
      "Victim",
      null,
      null,
      { emailVerified: true, provider: "google" }
    );
    expect(hijackBlocked).toBeNull();

    mockUserFindUnique.mockResolvedValueOnce(null);
    mockGetPlatformSettingsAsync.mockResolvedValueOnce({ allowRegistration: false });
    const closedReg = await provisionOAuthUser(
      "newuser@example.com",
      "New User",
      null,
      null,
      { emailVerified: true, provider: "google" }
    );
    expect(closedReg).toBeNull();
  });

  it("handles concurrent double-submission safely in verifyAndResetPassword without throwing P2025", async () => {
    mockResetFindFirst.mockResolvedValueOnce({
      id: "tok_id_1",
      email: "user@example.com",
      expiresAt: new Date(Date.now() + 60_000),
    });
    mockUserFindUnique.mockResolvedValueOnce({
      id: "u1",
      email: "user@example.com",
      isSuspended: false,
    });
    mockTransaction.mockImplementationOnce(async (fn: (tx: unknown) => Promise<boolean>) => {
      return fn({
        passwordResetToken: { deleteMany: vi.fn().mockResolvedValue({ count: 0 }) },
        user: { update: vi.fn() },
        userSession: { updateMany: vi.fn() },
        securityAuditLog: { create: vi.fn() },
      });
    });

    const res = await verifyAndResetPassword("raw_reset_token_123", "ValidPassword@123");
    expect(res.ok).toBe(false);
    expect(res.error).toContain("مسبقاً");
  });

  it("anonymizes account and cancels open bookings cleanly without deleting user or ledger history", async () => {
    mockUserFindUnique.mockResolvedValueOnce({
      id: "u_del",
      email: "del@example.com",
      username: "deluser",
      isDeleted: false,
    });
    const txServiceUpdate = vi.fn().mockResolvedValue({ count: 1 });
    const txBookingUpdate = vi.fn().mockResolvedValue({ count: 2 });
    const txUserUpdate = vi.fn().mockResolvedValue({});
    const txUserDel = vi.fn().mockResolvedValue({});
    mockTransaction.mockImplementationOnce(async (fn: (tx: unknown) => Promise<void>) => {
      await fn({
        consultationService: { updateMany: txServiceUpdate },
        appointmentBooking: { updateMany: txBookingUpdate },
        user: { update: txUserUpdate, delete: txUserDel },
      });
    });

    const out = await executeAccountDeletion("u_del", "admin_1");
    expect(out.ok).toBe(true);
    expect(txServiceUpdate).toHaveBeenCalledWith({
      where: { creatorId: "u_del" },
      data: { isActive: false },
    });
    expect(txBookingUpdate).toHaveBeenCalledWith({
      where: { creatorId: "u_del", status: { in: ["PENDING_PAYMENT", "CONFIRMED"] } },
      data: { status: "CANCELLED", cancelReason: "ACCOUNT_DELETED" },
    });
    expect(txUserUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "u_del" },
        data: expect.objectContaining({ isDeleted: true, isSuspended: true }),
      })
    );
    expect(txUserDel).not.toHaveBeenCalled();
  });

  it("rejects oversized passwords in validatePasswordChange", () => {
    const res = validatePasswordChange("current123", "X".repeat(129), "X".repeat(129));
    expect(res.valid).toBe(false);
    expect(res.error).toContain("128");
  });

  it("renders preloaded SocialOAuthButtons cleanly without internal admin instructions", () => {
    const html = renderToStaticMarkup(
      React.createElement(SocialOAuthButtons, {
        mode: "login",
        initialStatuses: [
          { provider: "google", label: "Google", isEnabled: true, showWhenDisabled: true },
          { provider: "facebook", label: "Facebook", isEnabled: false, showWhenDisabled: false },
          { provider: "apple", label: "Apple", isEnabled: false, showWhenDisabled: false },
        ],
      })
    );
    expect(html).toContain("المتابعة عبر Google");
    expect(html).not.toContain("Facebook");
    expect(html).not.toContain("لوحة الإدارة");
  });
});
