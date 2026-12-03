import crypto from "crypto";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

const {
  mockUserFindUnique,
  mockUserUpdate,
  mockResetTokenDeleteMany,
  mockResetTokenCreate,
  mockResetTokenFindFirst,
  mockUserSessionUpdateMany,
  mockSecurityAuditLogCreate,
  mockTransaction,
  mockPrisma,
} = vi.hoisted(() => {
  const fns = {
    userFindUnique: vi.fn(),
    userUpdate: vi.fn(),
    resetTokenDeleteMany: vi.fn(),
    resetTokenCreate: vi.fn(),
    resetTokenFindFirst: vi.fn(),
    userSessionUpdateMany: vi.fn(),
    securityAuditLogCreate: vi.fn(),
    transaction: vi.fn(),
  };
  return {
    mockUserFindUnique: fns.userFindUnique,
    mockUserUpdate: fns.userUpdate,
    mockResetTokenDeleteMany: fns.resetTokenDeleteMany,
    mockResetTokenCreate: fns.resetTokenCreate,
    mockResetTokenFindFirst: fns.resetTokenFindFirst,
    mockUserSessionUpdateMany: fns.userSessionUpdateMany,
    mockSecurityAuditLogCreate: fns.securityAuditLogCreate,
    mockTransaction: fns.transaction,
    mockPrisma: {
      user: { findUnique: fns.userFindUnique, update: fns.userUpdate },
      passwordResetToken: {
        deleteMany: fns.resetTokenDeleteMany,
        create: fns.resetTokenCreate,
        findFirst: fns.resetTokenFindFirst,
      },
      userSession: { updateMany: fns.userSessionUpdateMany },
      securityAuditLog: { create: fns.securityAuditLogCreate },
      $transaction: fns.transaction,
    },
  };
});

vi.mock("@/shared/db", () => ({ prisma: mockPrisma, db: mockPrisma }));
vi.mock("@/lib/prisma", () => ({ default: mockPrisma, prisma: mockPrisma }));
vi.mock("@/features/auth/server/session-revocation.service", () => ({
  markUserAuthStateInEdge: vi.fn().mockResolvedValue(undefined),
}));

import {
  createPasswordResetToken,
  verifyAndResetPassword,
} from "@/features/auth/services/password-reset.service";
import { sendPasswordResetEmail } from "@/lib/mailer";
import { POST as forgotPasswordPost } from "@/app/api/auth/forgot-password/route";
import { resetRateLimitStore } from "@/lib/rate-limiter";

const sha256 = (val: string) => crypto.createHash("sha256").update(val).digest("hex");
const mkReq = (email: string, ip: string) =>
  new NextRequest("https://anlinks.dev/api/auth/forgot-password", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify({ email }),
  });

describe("Password Reset Service & API Unit Tests", () => {
  const prevEnv = {
    NODE_ENV: process.env.NODE_ENV,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    EMAIL_FROM: process.env.EMAIL_FROM,
    NEXTAUTH_URL: process.env.NEXTAUTH_URL,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    VERCEL_URL: process.env.VERCEL_URL,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimitStore();
    vi.stubEnv("NODE_ENV", "test");
    process.env.RESEND_API_KEY = "re_test_key";
    delete process.env.EMAIL_FROM;
    process.env.NEXTAUTH_URL = "https://anlinks.dev";
    delete process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.VERCEL_URL;

    mockResetTokenDeleteMany.mockResolvedValue({ count: 1 });
    mockResetTokenCreate.mockResolvedValue({ id: "prt_1" });
    mockUserUpdate.mockResolvedValue({ id: "u_1" });
    mockUserSessionUpdateMany.mockResolvedValue({ count: 1 });
    mockSecurityAuditLogCreate.mockResolvedValue({ id: "log_1" });
    mockTransaction.mockImplementation(
      async (fn: (tx: typeof mockPrisma) => Promise<unknown>) => fn(mockPrisma)
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    for (const [key, val] of Object.entries(prevEnv)) {
      if (val === undefined) delete process.env[key];
      else process.env[key] = val;
    }
  });

  it("handles non-existent user safely without throwing error or creating a token", async () => {
    mockUserFindUnique.mockResolvedValueOnce(null);
    const res = await createPasswordResetToken("nonexistent@anlinks.dev");
    expect(res.ok).toBe(true);
    expect(res.token).toBeUndefined();
    expect(mockResetTokenCreate).not.toHaveBeenCalled();
  });

  it("refuses unverified OAuth-only accounts (passwordHash === null && emailVerified === null) without creating a token", async () => {
    mockUserFindUnique.mockResolvedValueOnce({
      id: "u_oauth_unverified",
      email: "oauth-unverified@anlinks.dev",
      isSuspended: false,
      passwordHash: null,
      emailVerified: null,
    });
    const res = await createPasswordResetToken("oauth-unverified@anlinks.dev");
    expect(res.ok).toBe(true);
    expect(res.token).toBeUndefined();
    expect(mockResetTokenCreate).not.toHaveBeenCalled();
  });

  it("rolls back created reset token and returns EMAIL_DELIVERY_FAILED when mail transport fails", async () => {
    vi.stubEnv("NODE_ENV", "production");
    delete process.env.RESEND_API_KEY;
    mockUserFindUnique.mockResolvedValueOnce({
      id: "u_1",
      email: "user@anlinks.dev",
      isSuspended: false,
      passwordHash: "hashed_pw",
      emailVerified: new Date(),
    });

    const res = await createPasswordResetToken("user@anlinks.dev");
    expect(res).toEqual({ ok: false, error: "EMAIL_DELIVERY_FAILED" });
    expect(res.token).toBeUndefined();
    expect(mockResetTokenCreate).toHaveBeenCalledTimes(1);
    const createdHash = mockResetTokenCreate.mock.calls[0][0].data.token as string;
    expect(mockResetTokenDeleteMany).toHaveBeenLastCalledWith({
      where: { token: createdHash },
    });
  });

  it("POST /api/auth/forgot-password returns 503 when email transport fails to send", async () => {
    vi.stubEnv("NODE_ENV", "production");
    mockUserFindUnique.mockResolvedValueOnce({
      id: "u_fail",
      email: "fail@anlinks.dev",
      isSuspended: false,
      passwordHash: "hashed_pw",
      emailVerified: new Date(),
    });
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("Resend outage", { status: 502 })
    );

    const res = await forgotPasswordPost(mkReq("fail@anlinks.dev", "198.51.100.51"));
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({
      success: false,
      error: "تعذر إرسال رسالة استعادة كلمة المرور حالياً. يرجى المحاولة لاحقاً.",
    });
  });

  it("enforces >= 150ms minimum timing floor in non-test environments for both missing and existing users", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ id: "msg_ok" }), { status: 200 })
    );

    mockUserFindUnique.mockResolvedValueOnce(null);
    const startMissing = Date.now();
    const missingRes = await forgotPasswordPost(mkReq("missing@anlinks.dev", "198.51.100.61"));
    expect(missingRes.status).toBe(200);
    expect(Date.now() - startMissing).toBeGreaterThanOrEqual(140);

    mockUserFindUnique.mockResolvedValueOnce({
      id: "u_ok",
      email: "existing@anlinks.dev",
      isSuspended: false,
      passwordHash: "hashed_pw",
      emailVerified: new Date(),
    });
    const startExisting = Date.now();
    const existingRes = await forgotPasswordPost(mkReq("existing@anlinks.dev", "198.51.100.62"));
    expect(existingRes.status).toBe(200);
    expect(Date.now() - startExisting).toBeGreaterThanOrEqual(140);
  });

  it("aligns EMAIL_FROM default to noreply@anlinks.app and resolves baseUrl fallback order", async () => {
    delete process.env.NEXTAUTH_URL;
    process.env.VERCEL_URL = "preview-123.vercel.app/";
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "msg_1" }), { status: 200 }));

    const result = await sendPasswordResetEmail("user@anlinks.dev", "tok_abc");
    expect(result.sent).toBe(true);
    const payload = JSON.parse(String((fetchSpy.mock.calls[0][1] as RequestInit).body));
    expect(payload.from).toBe("AN LINKS <noreply@anlinks.app>");
    expect(payload.html).toContain("https://preview-123.vercel.app/reset-password?token=tok_abc");
  });

  it("rejects reset when token is missing or password is too short", async () => {
    const res1 = await verifyAndResetPassword("", "ValidPass123!");
    expect(res1.ok).toBe(false);
    expect(res1.error).toContain("غير صالح");

    const res2 = await verifyAndResetPassword("sometoken", "short");
    expect(res2.ok).toBe(false);
    expect(res2.error).toContain("8 أحرف");
  });

  it("rejects reset with non-existent token", async () => {
    mockResetTokenFindFirst.mockResolvedValueOnce(null);
    const res = await verifyAndResetPassword("definitely_not_a_valid_token_xyz_123", "ValidNewPassword123!");
    expect(res.ok).toBe(false);
    expect(res.error).toContain("غير صالح أو منتهي الصلاحية");
  });

  it("rejects expired hashed token and deletes it", async () => {
    const expiredToken = "expired_token_mock_test_123456789";
    mockResetTokenFindFirst.mockResolvedValueOnce({
      id: "prt_exp",
      email: "reset-test@anlinks.dev",
      token: sha256(expiredToken),
      expiresAt: new Date(Date.now() - 60000),
    });

    const res = await verifyAndResetPassword(expiredToken, "ValidNewPassword123!");
    expect(res.ok).toBe(false);
    expect(res.error).toContain("انتهت صلاحية");
    expect(mockResetTokenDeleteMany).toHaveBeenCalledWith({ where: { id: "prt_exp" } });
  });
});
