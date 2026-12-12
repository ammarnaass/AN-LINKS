import crypto from "crypto";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

const {
  mockUserFindUnique,
  mockUserCreate,
  mockUserUpdate,
  mockTokenDeleteMany,
  mockTokenCreate,
  mockTokenFindUnique,
  mockTransaction,
  mockGetServerAuthStatus,
  mockGetPlatformSettingsAsync,
  mockRecordReferralAttribution,
  mockPrisma,
} = vi.hoisted(() => {
  const fns = {
    userFindUnique: vi.fn(),
    userCreate: vi.fn(),
    userUpdate: vi.fn(),
    tokenDeleteMany: vi.fn(),
    tokenCreate: vi.fn(),
    tokenFindUnique: vi.fn(),
    transaction: vi.fn(),
  };
  return {
    mockUserFindUnique: fns.userFindUnique,
    mockUserCreate: fns.userCreate,
    mockUserUpdate: fns.userUpdate,
    mockTokenDeleteMany: fns.tokenDeleteMany,
    mockTokenCreate: fns.tokenCreate,
    mockTokenFindUnique: fns.tokenFindUnique,
    mockTransaction: fns.transaction,
    mockGetServerAuthStatus: vi.fn(),
    mockGetPlatformSettingsAsync: vi.fn(),
    mockRecordReferralAttribution: vi.fn(),
    mockPrisma: {
      user: { findUnique: fns.userFindUnique, create: fns.userCreate, update: fns.userUpdate },
      emailVerificationToken: { deleteMany: fns.tokenDeleteMany, create: fns.tokenCreate, findUnique: fns.tokenFindUnique },
      $transaction: fns.transaction,
    },
  };
});

vi.mock("@/shared/db", () => ({ prisma: mockPrisma, db: mockPrisma }));
vi.mock("@/shared/db/prisma", () => ({ default: mockPrisma, prisma: mockPrisma }));
vi.mock("@/features/auth/server/session-guard", () => ({
  getServerAuthStatus: mockGetServerAuthStatus,
}));
vi.mock("@/features/admin/server/admin.service", () => ({
  getPlatformSettingsAsync: mockGetPlatformSettingsAsync,
}));
vi.mock("@/shared/lib/platform-runtime.server", () => ({
  getPlatformSettingsAsync: mockGetPlatformSettingsAsync,
}));
vi.mock("@/features/affiliate/server/affiliate.service", () => ({
  recordReferralAttribution: mockRecordReferralAttribution,
}));

import {
  createAndSendVerificationToken,
  verifyEmailToken,
} from "@/features/auth/server/email-verification.service";
import { GET as verifyEmailGet, POST as verifyEmailPost } from "@/app/api/auth/verify-email/route";
import { POST as resendVerificationPost } from "@/app/api/auth/resend-verification/route";
import { POST as registerPost } from "@/app/api/auth/register/route";
import { resetRateLimitStore } from "@/shared/lib/rate-limiter";

const sha256 = (val: string) => crypto.createHash("sha256").update(val).digest("hex");

describe("Email Verification Flow (PRD AUTH-1)", () => {
  const prevResendKey = process.env.RESEND_API_KEY;
  const prevNextAuthUrl = process.env.NEXTAUTH_URL;

  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimitStore();
    process.env.RESEND_API_KEY = "re_test_key";
    process.env.NEXTAUTH_URL = "https://anlinks.dev";
    mockGetServerAuthStatus.mockResolvedValue({ isAuthenticated: false, isRegistered: false, isAdmin: false, user: null, sessionToken: null });
    mockGetPlatformSettingsAsync.mockResolvedValue({ allowRegistration: true });
    mockRecordReferralAttribution.mockResolvedValue(undefined);
    mockTokenDeleteMany.mockResolvedValue({ count: 1 });
    mockTokenCreate.mockResolvedValue({ id: "tok_1" });
    mockUserUpdate.mockResolvedValue({ id: "u_1", emailVerified: new Date() });
    mockTransaction.mockImplementation(async (fn: (tx: typeof mockPrisma) => Promise<unknown>) => fn(mockPrisma));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (prevResendKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = prevResendKey;
    if (prevNextAuthUrl === undefined) delete process.env.NEXTAUTH_URL;
    else process.env.NEXTAUTH_URL = prevNextAuthUrl;
  });

  it("stores SHA-256 hash in DB with 24h expiry and emails raw token link", async () => {
    mockUserFindUnique.mockResolvedValueOnce({ id: "u_1", email: "sara@anlinks.dev", isSuspended: false, emailVerified: null });
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "msg_1" }), { status: 200 }));

    const result = await createAndSendVerificationToken("  Sara@anlinks.dev ");
    expect(result).toEqual({ sent: true });
    expect(mockTokenDeleteMany).toHaveBeenCalledWith({ where: { email: "sara@anlinks.dev" } });

    const createdData = mockTokenCreate.mock.calls[0][0].data;
    expect(createdData.email).toBe("sara@anlinks.dev");
    const ttlMs = createdData.expiresAt.getTime() - Date.now();
    expect(ttlMs).toBeGreaterThan(23 * 60 * 60 * 1000);
    expect(ttlMs).toBeLessThanOrEqual(24 * 60 * 60 * 1000 + 5000);

    const mailBody = JSON.parse(String((fetchSpy.mock.calls[0][1] as RequestInit).body));
    const match = String(mailBody.html).match(/\/verify-email\?token=([a-f0-9]+)/i);
    expect(match).not.toBeNull();
    const rawToken = match![1];
    expect(createdData.token).not.toBe(rawToken);
    expect(createdData.token).toBe(sha256(rawToken));
  });

  it("rejects expired tokens (>24h) and deletes them without verifying user", async () => {
    const rawToken = "expired_raw_token_123";
    mockTokenFindUnique.mockResolvedValueOnce({
      id: "tok_exp",
      email: "sara@anlinks.dev",
      token: sha256(rawToken),
      expiresAt: new Date(Date.now() - 1000),
    });

    const res = await verifyEmailToken(rawToken);
    expect(res.ok).toBe(false);
    expect(res.error).toContain("انتهت");
    expect(mockTokenDeleteMany).toHaveBeenCalledWith({ where: { id: "tok_exp" } });
    expect(mockUserUpdate).not.toHaveBeenCalled();
  });

  it("consumes valid token once, sets User.emailVerified, and rejects replay", async () => {
    const rawToken = "valid_raw_token_456";
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const record = {
      id: "tok_ok",
      email: "sara@anlinks.dev",
      token: tokenHash,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    };
    mockTokenFindUnique.mockResolvedValueOnce(record).mockResolvedValueOnce(null);
    mockUserFindUnique.mockResolvedValueOnce({
      id: "u_1",
      email: "sara@anlinks.dev",
      isSuspended: false,
      emailVerified: null,
    });

    const first = await verifyEmailToken(rawToken);
    expect(first).toEqual({ ok: true });
    expect(mockTokenDeleteMany).toHaveBeenCalledWith({ where: { id: "tok_ok" } });
    expect(mockUserUpdate).toHaveBeenCalledWith({
      where: { id: "u_1" },
      data: { emailVerified: expect.any(Date) },
    });

    const replay = await verifyEmailToken(rawToken);
    expect(replay.ok).toBe(false);
  });

  it("GET /api/auth/verify-email redirects without consuming token; POST consumes it", async () => {
    const getReq = new NextRequest("https://anlinks.dev/api/auth/verify-email?token=abc123");
    const getRes = await verifyEmailGet(getReq);
    expect(getRes.status).toBe(307);
    expect(getRes.headers.get("location")).toContain("/verify-email?token=abc123");
    expect(mockTokenFindUnique).not.toHaveBeenCalled();

    const rawToken = "post_raw_token_789";
    mockTokenFindUnique.mockResolvedValueOnce({
      id: "tok_post",
      email: "sara@anlinks.dev",
      token: crypto.createHash("sha256").update(rawToken).digest("hex"),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });
    mockUserFindUnique.mockResolvedValueOnce({
      id: "u_1",
      email: "sara@anlinks.dev",
      isSuspended: false,
      emailVerified: null,
    });

    const postReq = new NextRequest("https://anlinks.dev/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": "198.51.100.10" },
      body: JSON.stringify({ token: rawToken }),
    });
    const postRes = await verifyEmailPost(postReq);
    expect(postRes.status).toBe(200);
    expect((await postRes.json()).success).toBe(true);
  });

  it("POST /api/auth/resend-verification preserves non-enumeration, rate-limits, and returns 503 on mail failure", async () => {
    const mkReq = (email: string, ip = "198.51.100.20") =>
      new NextRequest("https://anlinks.dev/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": ip },
        body: JSON.stringify({ email }),
      });

    mockUserFindUnique.mockResolvedValueOnce({ id: "u_fail", email: "fail@anlinks.dev", isSuspended: false, emailVerified: null });
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response("Resend outage", { status: 502 }));
    const failRes = await resendVerificationPost(mkReq("fail@anlinks.dev", "198.51.100.21"));
    expect(failRes.status).toBe(503);
    expect((await failRes.json()).success).toBe(false);

    mockUserFindUnique.mockResolvedValueOnce(null);
    const res1 = await resendVerificationPost(mkReq("unknown@anlinks.dev"));
    expect(res1.status).toBe(200);
    expect((await res1.json()).success).toBe(true);

    for (let i = 0; i < 4; i++) {
      mockUserFindUnique.mockResolvedValueOnce(null);
      await resendVerificationPost(mkReq(`u${i}@anlinks.dev`));
    }
    expect((await resendVerificationPost(mkReq("extra@anlinks.dev"))).status).toBe(429);
  });

  it("POST /api/auth/register triggers verification email and returns requiresEmailVerification", async () => {
    mockUserFindUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: "u_new", email: "newuser@anlinks.dev", isSuspended: false, emailVerified: null });
    mockUserCreate.mockResolvedValueOnce({ id: "u_new", email: "newuser@anlinks.dev", username: "newuser", profile: { displayName: "New User" } });
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response(JSON.stringify({ id: "msg_reg" }), { status: 200 }));

    const req = new Request("https://anlinks.dev/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": "198.51.100.30" },
      body: JSON.stringify({ email: "newuser@anlinks.dev", password: "Password123!", username: "newuser", displayName: "New User" }),
    });
    const res = await registerPost(req);
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json).toMatchObject({ success: true, requiresEmailVerification: true, verificationEmailSent: true });
    expect(mockTokenCreate).toHaveBeenCalledTimes(1);
  });
});
