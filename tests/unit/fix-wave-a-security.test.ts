import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

const {
  mockGetServerSession,
  mockGetToken,
  mockGetServerAuthStatus,
  mockPrisma,
  mockUpdateProfileData,
  mockGetActiveSubscription,
  mockSafePinnedWebhookPost,
  mockBuildGoogleCalendarAuthUrl,
} = vi.hoisted(() => ({
  mockGetServerSession: vi.fn(),
  mockGetToken: vi.fn(),
  mockGetServerAuthStatus: vi.fn(),
  mockUpdateProfileData: vi.fn(),
  mockGetActiveSubscription: vi.fn(),
  mockSafePinnedWebhookPost: vi.fn(),
  mockBuildGoogleCalendarAuthUrl: vi.fn(),
  mockPrisma: {
    creatorWebhookEndpoint: { findFirst: vi.fn(), upsert: vi.fn(), deleteMany: vi.fn() },
    webhookOutbox: { updateMany: vi.fn(), findMany: vi.fn(), update: vi.fn(), create: vi.fn() },
    report: { create: vi.fn() },
  },
}));

vi.mock("next-auth", () => ({ getServerSession: mockGetServerSession }));
vi.mock("next-auth/jwt", () => ({ getToken: mockGetToken }));
vi.mock("@/features/auth/server/session-guard", () => ({
  getServerAuthStatus: mockGetServerAuthStatus,
}));
vi.mock("@/shared/db", () => ({ prisma: mockPrisma }));
vi.mock("@/shared/db/prisma", () => ({ default: mockPrisma, prisma: mockPrisma }));
vi.mock("@/features/settings/server/profile.service", () => ({
  getProfileData: vi.fn(),
  updateProfileData: mockUpdateProfileData,
}));
vi.mock("@/features/settings/server/subscription.service", () => ({
  getActiveSubscription: mockGetActiveSubscription,
}));
vi.mock("@/shared/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/server")>();
  return { ...actual, getActiveSubscription: mockGetActiveSubscription };
});
vi.mock("@/features/webhooks/server/ssrf-fetch.service", () => ({
  safePinnedWebhookPost: mockSafePinnedWebhookPost,
}));
vi.mock("@/features/appointments/server/google-calendar.service", () => ({
  buildGoogleCalendarAuthUrl: mockBuildGoogleCalendarAuthUrl,
}));

import { middleware } from "@/middleware";
import { resolveWebhookSigningSecret } from "@/features/webhooks/server/webhook-signer.service";
import { processPendingOutboxBatch } from "@/features/webhooks/server/webhook-outbox.service";
import { POST as settingsWebhooksPost } from "@/app/api/settings/webhooks/route";
import { PUT as settingsProfilePut } from "@/app/api/settings/profile/route";
import { GET as calendarConnectGet } from "@/app/api/appointments/calendar/connect/route";
import { POST as reportsPost } from "@/app/api/reports/route";
import { encryptSecret } from "@/shared/lib/crypto";
import { resetRateLimitStore } from "@/shared/lib/rate-limiter";
import crypto from "crypto";

function encryptWith32HexIv(plainText: string, keyHex: string): string {
  const iv = crypto.randomBytes(16); // 32 hex chars IV
  const cipher = crypto.createCipheriv("aes-256-gcm", Buffer.from(keyHex, "hex"), iv);
  let encrypted = cipher.update(plainText, "utf8", "hex");
  encrypted += cipher.final("hex");
  const authTag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted}`;
}

describe("Fix Wave A Security & Routing Remediation", () => {
  const prevEnv = { ...process.env };
  const validKey = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
  const wrongKey = "fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210";

  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimitStore();
    process.env.PAYMENT_ENCRYPTION_KEY = validKey;
    mockGetToken.mockResolvedValue(null);
    mockGetServerSession.mockResolvedValue({ user: { id: "user_1", role: "USER" } });
    mockGetServerAuthStatus.mockResolvedValue({
      isAuthenticated: true,
      sessionToken: "sess_1",
      user: { id: "user_1", role: "USER" },
    });
    mockGetActiveSubscription.mockResolvedValue({ quotas: { allowOutgoingWebhooks: true } });
    mockUpdateProfileData.mockResolvedValue({ id: "user_1", displayName: "Updated" });
    mockSafePinnedWebhookPost.mockResolvedValue({ ok: true, status: 200 });
    mockBuildGoogleCalendarAuthUrl.mockReturnValue("https://accounts.google.com/o/oauth2/v2/auth?mock=1");
  });

  afterEach(() => {
    process.env = { ...prevEnv };
    vi.restoreAllMocks();
    resetRateLimitStore();
  });

  it("allows anonymous access only to specific token-gated/visitor endpoints while keeping CRUD protected", async () => {
    const allowedAnonymous = [
      { method: "GET", path: "/api/products/prod_1/guide?token=tok" },
      { method: "GET", path: "/api/orders/ord_1/receipt?token=tok" },
      { method: "GET", path: "/api/appointments/appt_1/calendar?token=tok" },
      { method: "POST", path: "/api/notifications/notif_1/click" },
    ];

    for (const item of allowedAnonymous) {
      const res = await middleware(
        new NextRequest(`https://anlinks.dev${item.path}`, {
          method: item.method,
          headers: { host: "anlinks.dev", origin: "https://anlinks.dev", "sec-fetch-site": "same-origin" },
        })
      );
      expect(res.status, `${item.method} ${item.path} should not 401`).not.toBe(401);
    }

    const stillProtected = [
      { method: "POST", path: "/api/products/prod_1/guide" },
      { method: "POST", path: "/api/products" },
      { method: "PATCH", path: "/api/products/prod_1" },
      { method: "GET", path: "/api/orders" },
      { method: "POST", path: "/api/orders/ord_1/receipt" },
      { method: "GET", path: "/api/appointments" },
      { method: "POST", path: "/api/appointments/appt_1/calendar" },
      { method: "GET", path: "/api/notifications/notif_1/click" },
      { method: "POST", path: "/api/notifications" },
    ];

    for (const item of stillProtected) {
      const res = await middleware(
        new NextRequest(`https://anlinks.dev${item.path}`, {
          method: item.method,
          headers: { host: "anlinks.dev", origin: "https://anlinks.dev", "sec-fetch-site": "same-origin" },
        })
      );
      expect(res.status, `${item.method} ${item.path} should return 401`).toBe(401);
    }
  });

  it("exempts PSP webhooks and cron routes from 503 during maintenance mode", async () => {
    process.env.UPSTASH_REDIS_REST_URL = "https://redis.example.test";
    process.env.UPSTASH_REDIS_REST_TOKEN = "token_123";
    vi.spyOn(globalThis, "fetch").mockImplementation(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({ result: JSON.stringify({ maintenanceMode: true, maintenanceMessage: "Upgrading" }) }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
    );

    const normalRes = await middleware(new NextRequest("https://anlinks.dev/api/bio/demo", { method: "GET" }));
    expect(normalRes.status).toBe(503);

    const exemptDuringMaintenance = [
      { method: "POST", path: "/api/payments/webhook/stripe" },
      { method: "POST", path: "/api/subscriptions/webhooks/moyasar" },
      { method: "POST", path: "/api/webhooks/social-commerce/instagram" },
      { method: "GET", path: "/api/cron/dispatch-webhooks" },
    ];

    for (const item of exemptDuringMaintenance) {
      const res = await middleware(new NextRequest(`https://anlinks.dev${item.path}`, { method: item.method }));
      expect(res.status, `${item.method} ${item.path} must not 503 during maintenance`).not.toBe(503);
    }
  });

  it("fails closed in resolveWebhookSigningSecret for 24-hex and 32-hex IV ciphertexts when decryption fails", () => {
    const encrypted24 = encryptSecret("whsec_real_secret_24");
    const encrypted32 = encryptWith32HexIv("whsec_real_secret_32", validKey);

    expect(resolveWebhookSigningSecret(encrypted24)).toBe("whsec_real_secret_24");
    expect(resolveWebhookSigningSecret(encrypted32)).toBe("whsec_real_secret_32");
    expect(resolveWebhookSigningSecret("whsec_legacy_plaintext")).toBe("whsec_legacy_plaintext");

    process.env.PAYMENT_ENCRYPTION_KEY = wrongKey;
    expect(resolveWebhookSigningSecret(encrypted24)).toBe("");
    expect(resolveWebhookSigningSecret(encrypted32)).toBe("");
  });

  it("fails closed in POST /api/settings/webhooks instead of double-encrypting undecryptable secret", async () => {
    const staleCiphertext = encryptSecret("whsec_old_secret");
    process.env.PAYMENT_ENCRYPTION_KEY = wrongKey;

    mockPrisma.creatorWebhookEndpoint.findFirst.mockResolvedValueOnce({
      id: "ep_1",
      creatorId: "user_1",
      url: "https://198.51.100.10/hook",
      secretEncrypted: staleCiphertext,
      events: ["order.paid"],
    });

    const res = await settingsWebhooksPost(
      new NextRequest("https://anlinks.dev/api/settings/webhooks", {
        method: "POST",
        headers: { host: "anlinks.dev", origin: "https://anlinks.dev", "content-type": "application/json" },
        body: JSON.stringify({ url: "https://198.51.100.11/hook", events: ["order.paid"] }),
      })
    );

    expect(res.status).toBe(500);
    expect(mockPrisma.creatorWebhookEndpoint.upsert).not.toHaveBeenCalled();
  });

  it("marks outbox delivery failed cleanly without sending when signing secret fails to decrypt", async () => {
    const staleCiphertext = encryptSecret("whsec_old_secret");
    process.env.PAYMENT_ENCRYPTION_KEY = wrongKey;

    mockPrisma.webhookOutbox.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.webhookOutbox.findMany.mockResolvedValueOnce([
      {
        id: "ob_1",
        payload: { event: "order.paid" },
        attempts: 0,
        endpoint: {
          url: "https://198.51.100.10/hook",
          secretEncrypted: staleCiphertext,
        },
      },
    ]);
    mockPrisma.webhookOutbox.update.mockResolvedValueOnce({});

    const result = await processPendingOutboxBatch(10);

    expect(result.failedCount).toBe(1);
    expect(result.successCount).toBe(0);
    expect(mockSafePinnedWebhookPost).not.toHaveBeenCalled();
    expect(mockPrisma.webhookOutbox.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "ob_1" },
        data: expect.objectContaining({
          status: "FAILED",
          lastError: "WEBHOOK_SECRET_DECRYPT_FAILED",
        }),
      })
    );
  });

  it("rate limits PUT /api/settings/profile per user (HTTP 429)", async () => {
    let hit429 = false;
    let lastRes: Response | null = null;

    for (let i = 0; i < 15; i++) {
      const res = await settingsProfilePut(
        new NextRequest("https://anlinks.dev/api/settings/profile", {
          method: "PUT",
          headers: { host: "anlinks.dev", origin: "https://anlinks.dev", "content-type": "application/json" },
          body: JSON.stringify({ displayName: "Test User" }),
        })
      );
      lastRes = res;
      if (res.status === 429) {
        hit429 = true;
        break;
      }
    }

    expect(hit429).toBe(true);
    expect(lastRes?.headers.get("Retry-After")).toBeTruthy();
    expect(mockUpdateProfileData).toHaveBeenCalledTimes(10);
  });

  it("uses req.nextUrl.origin in calendar connect and getClientIp in reports", async () => {
    const calRes = await calendarConnectGet(
      new NextRequest("https://app.anlinks.dev/api/appointments/calendar/connect", {
        method: "GET",
        headers: {
          host: "evil.example",
          "x-forwarded-proto": "http",
        },
      })
    );
    expect(calRes.status).toBe(200);
    expect(mockBuildGoogleCalendarAuthUrl).toHaveBeenCalledWith(
      "user_1",
      "https://app.anlinks.dev/api/appointments/calendar/callback"
    );

    mockPrisma.report.create.mockResolvedValueOnce({ id: "rep_1" });
    const repRes = await reportsPost(
      new NextRequest("https://anlinks.dev/api/reports", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": "1.2.3.4, 198.51.100.77",
        },
        body: JSON.stringify({ username: "creator1", reason: "SPAM" }),
      })
    );
    expect(repRes.status).toBe(201);
    expect(mockPrisma.report.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          reporterIp: "198.51.100.0/24",
        }),
      })
    );
  });
});
