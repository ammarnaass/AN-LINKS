import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { validateWebhookUrl } from "@/features/webhooks/server/webhooks-url.validator";
import { resolveWebhookSigningSecret } from "@/features/webhooks/server/webhook-signer.service";
import { encryptSecret } from "@/shared/lib/crypto";
import {
  createUnsubscribeSignature,
  verifyUnsubscribeSignature,
  escapeHtml,
} from "@/shared/lib/html-escape";
import { GET as cronGet, POST as cronPost } from "@/app/api/cron/dispatch-webhooks/route";
import { PATCH as adminPayoutPatch } from "@/app/api/admin/payouts/route";
import { PATCH as adminBookingsPatch } from "@/app/api/admin/bookings/route";
import { PUT as adminAuthProvidersPut } from "@/app/api/admin/auth-providers/route";
import { PATCH as adminSettingsPatch } from "@/app/api/admin/settings/route";
import { POST as adminUserRolePost } from "@/app/api/admin/users/[id]/role/route";
import { POST as adminUserSuspendPost } from "@/app/api/admin/users/[id]/suspend/route";
import { DELETE as adminUserDelete } from "@/app/api/admin/users/[id]/delete/route";
import { DELETE as adminSessionDelete } from "@/app/api/admin/sessions/[id]/route";
import { POST as linksPost, PUT as linksPut } from "@/app/api/links/route";
import { PATCH as linkPatch, DELETE as linkDelete } from "@/app/api/links/[id]/route";
import { PATCH as profilePatch } from "@/app/api/profile/route";
import { POST as uploadPost } from "@/app/api/upload/route";
import { POST as subscriptionCheckoutPost } from "@/app/api/subscriptions/checkout/route";
import { POST as storeCheckoutPost } from "@/app/api/bio/[username]/checkout/route";
import { isSecureCookieEnvironment, SESSION_VERIFIED_IN_JWT } from "@/features/auth/server/auth-constants";
import { middleware } from "@/middleware";
import { prisma } from "@/shared/db";
import { getServerSession } from "next-auth";

vi.mock("next-auth", () => ({
  getServerSession: vi.fn(),
}));

describe("P0 Security & Integration Remediation Suite", () => {
  const prevEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getServerSession).mockReset();
  });

  afterEach(() => {
    process.env = { ...prevEnv };
    vi.mocked(getServerSession).mockReset();
  });

  it("blocks extended SSRF vectors (CGNAT, IPv6 mapped, credential URLs, numeric IP)", () => {
    expect(validateWebhookUrl("http://100.64.0.1/hook")).toBe(false);
    expect(validateWebhookUrl("http://[::ffff:127.0.0.1]/hook")).toBe(false);
    expect(validateWebhookUrl("http://user:pass@hooks.zapier.com/hook")).toBe(false);
    expect(validateWebhookUrl("http://2130706433/hook")).toBe(false);
    expect(validateWebhookUrl("https://hooks.zapier.com/hooks/catch/123")).toBe(true);
  });

  it("decrypts encrypted webhook secrets while keeping legacy plaintext secrets compatible", () => {
    process.env.PAYMENT_ENCRYPTION_KEY =
      "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
    const plain = "whsec_live_test_secret_987";
    const encrypted = encryptSecret(plain);
    expect(encrypted).not.toBe(plain);
    expect(resolveWebhookSigningSecret(encrypted)).toBe(plain);
    expect(resolveWebhookSigningSecret(plain)).toBe(plain);
  });

  it("enforces fail-closed CRON_SECRET verification with timingSafeEqual on GET and POST", async () => {
    delete process.env.CRON_SECRET;
    const noSecretRes = await cronGet(new NextRequest("http://localhost/api/cron/dispatch-webhooks"));
    expect(noSecretRes.status).toBe(500);

    process.env.CRON_SECRET = "super_cron_secret_test_123";
    const badAuthRes = await cronPost(
      new NextRequest("http://localhost/api/cron/dispatch-webhooks", {
        method: "POST",
        headers: { authorization: "Bearer internal_cron_secret" },
      })
    );
    expect(badAuthRes.status).toBe(401);
  });

  it("enforces admin authorization on /api/admin/payouts", async () => {
    vi.mocked(getServerSession).mockResolvedValueOnce(null);
    const unauthRes = await adminPayoutPatch(
      new NextRequest("http://localhost/api/admin/payouts", {
        method: "PATCH",
        body: JSON.stringify({ payoutId: "p1", action: "APPROVE" }),
      })
    );
    expect(unauthRes.status).toBe(401);

    vi.mocked(getServerSession).mockResolvedValueOnce({
      user: { id: "u1", role: "USER", sessionToken: "tok_u1" },
      [SESSION_VERIFIED_IN_JWT]: true,
    } as never);
    const nonAdminRes = await adminPayoutPatch(
      new NextRequest("http://localhost/api/admin/payouts", {
        method: "PATCH",
        body: JSON.stringify({ payoutId: "p1", action: "APPROVE" }),
      })
    );
    expect(nonAdminRes.status).toBe(403);
  });

  it("rejects live digital product checkout when active gateway is not in test mode (HTTP 402)", async () => {
    delete process.env.STRIPE_SECRET_KEY;

    const userSpy = vi.spyOn(prisma.user, "findUnique").mockResolvedValueOnce({
      id: "creator_offline_1",
      isSuspended: false,
      profile: { whatsappAlertsEnabled: false },
    } as never);
    const productSpy = vi.spyOn(prisma.digitalProduct, "findFirst").mockResolvedValueOnce({
      id: "prod_offline_1",
      creatorId: "creator_offline_1",
      title: "Offline Test Guide",
      price: 50,
      currency: "SAR",
      isActive: true,
      stockLimit: null,
      salesCount: 0,
      isScarcityActive: false,
      flashSalePrice: null,
      flashSaleEndsAt: null,
      pppEnabled: false,
      isOrderBumpActive: false,
      orderBumpProductId: null,
      bumpPrice: null,
    } as never);
    const findFirstSpy = vi.spyOn(prisma.paymentGateway, "findFirst").mockResolvedValueOnce({
      id: "gw_live",
      code: "stripe",
      nameAr: "Stripe Live",
      nameEn: "Stripe",
      category: "CARD",
      isEnabled: true,
      isTestMode: false,
      publishableKey: "pk_live_123",
      secretKeyEncrypted: null,
      webhookSecret: null,
      feePercentage: 2.9,
      feeFixed: 1,
      supportedCurrencies: ["SAR", "USD", "AED"],
      sortOrder: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as never);
    const currencySpy = vi.spyOn(prisma.currencyConfig, "findMany").mockResolvedValue([] as never);

    try {
      const res = await storeCheckoutPost(
        new NextRequest("http://localhost/api/bio/offlinecreator/checkout", {
          method: "POST",
          body: JSON.stringify({
            productId: "prod_offline_1",
            buyerEmail: "buyer@example.com",
            gatewayCode: "stripe",
          }),
        }),
        { params: Promise.resolve({ username: "offlinecreator" }) }
      );
      expect(res.status).toBe(402);
    } finally {
      currencySpy.mockRestore();
      findFirstSpy.mockRestore();
      productSpy.mockRestore();
      userSpy.mockRestore();
    }
  }, 15_000);

  it("creates and verifies HMAC unsubscribe tokens and escapes HTML cleanly", () => {
    const sig = createUnsubscribeSignature("creator_1", "Sub@Example.com");
    expect(verifyUnsubscribeSignature("creator_1", "sub@example.com", sig)).toBe(true);
    expect(verifyUnsubscribeSignature("creator_2", "sub@example.com", sig)).toBe(false);
    expect(escapeHtml('<script>alert("x")</script>')).toBe(
      "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;"
    );
  });

  it("blocks cross-origin and cross-site mutating requests with 403 across admin & creator routes", async () => {
    const paramsCtx = { params: Promise.resolve({ id: "target_1" }) };
    const targets: Array<{
      name: string;
      method: string;
      url: string;
      call: (req: NextRequest) => Promise<Response>;
    }> = [
      { name: "admin/auth-providers PUT", method: "PUT", url: "https://anlinks.dev/api/admin/auth-providers", call: (r) => adminAuthProvidersPut(r) },
      { name: "admin/settings PATCH", method: "PATCH", url: "https://anlinks.dev/api/admin/settings", call: (r) => adminSettingsPatch(r) },
      { name: "admin/payouts PATCH", method: "PATCH", url: "https://anlinks.dev/api/admin/payouts", call: (r) => adminPayoutPatch(r) },
      { name: "admin/bookings PATCH", method: "PATCH", url: "https://anlinks.dev/api/admin/bookings", call: (r) => adminBookingsPatch(r) },
      { name: "admin/users/role POST", method: "POST", url: "https://anlinks.dev/api/admin/users/target_1/role", call: (r) => adminUserRolePost(r, paramsCtx) },
      { name: "admin/users/suspend POST", method: "POST", url: "https://anlinks.dev/api/admin/users/target_1/suspend", call: (r) => adminUserSuspendPost(r, paramsCtx) },
      { name: "admin/users/delete DELETE", method: "DELETE", url: "https://anlinks.dev/api/admin/users/target_1/delete", call: (r) => adminUserDelete(r, paramsCtx) },
      { name: "admin/sessions DELETE", method: "DELETE", url: "https://anlinks.dev/api/admin/sessions/target_1", call: (r) => adminSessionDelete(r, paramsCtx) },
      { name: "links POST", method: "POST", url: "https://anlinks.dev/api/links", call: (r) => linksPost(r) },
      { name: "links PUT", method: "PUT", url: "https://anlinks.dev/api/links", call: (r) => linksPut(r) },
      { name: "links/[id] PATCH", method: "PATCH", url: "https://anlinks.dev/api/links/target_1", call: (r) => linkPatch(r, paramsCtx) },
      { name: "links/[id] DELETE", method: "DELETE", url: "https://anlinks.dev/api/links/target_1", call: (r) => linkDelete(r, paramsCtx) },
      { name: "profile PATCH", method: "PATCH", url: "https://anlinks.dev/api/profile", call: (r) => profilePatch(r) },
      { name: "upload POST", method: "POST", url: "https://anlinks.dev/api/upload", call: (r) => uploadPost(r) },
      { name: "subscriptions/checkout POST", method: "POST", url: "https://anlinks.dev/api/subscriptions/checkout", call: (r) => subscriptionCheckoutPost(r) },
    ];

    vi.mocked(getServerSession).mockResolvedValue({ user: { id: "u_admin", role: "ADMIN" } } as never);
    try {
      for (const t of targets) {
        const originRes = await t.call(
          new NextRequest(t.url, { method: t.method, headers: { origin: "https://evil.example" } })
        );
        expect(originRes.status, `${t.name} origin`).toBe(403);
        const secFetchRes = await t.call(
          new NextRequest(t.url, { method: t.method, headers: { "sec-fetch-site": "cross-site" } })
        );
        expect(secFetchRes.status, `${t.name} sec-fetch-site`).toBe(403);
      }
    } finally {
      vi.mocked(getServerSession).mockReset();
    }
  });

  it("enforces same-origin CSRF in middleware for mutating /api/admin/* requests", async () => {
    const adminMutations = [
      { method: "PATCH", path: "/api/admin/payouts" },
      { method: "POST", path: "/api/admin/notifications" },
      { method: "PUT", path: "/api/admin/financials/gateways" },
      { method: "DELETE", path: "/api/admin/platforms/1" },
    ];
    for (const item of adminMutations) {
      const crossOrigin = await middleware(
        new NextRequest(`https://anlinks.dev${item.path}`, { method: item.method, headers: { origin: "https://evil.example" } })
      );
      expect(crossOrigin.status, `middleware ${item.method} ${item.path} origin`).toBe(403);
      const crossSite = await middleware(
        new NextRequest(`https://anlinks.dev${item.path}`, { method: item.method, headers: { "sec-fetch-site": "cross-site" } })
      );
      expect(crossSite.status, `middleware ${item.method} ${item.path} sec-fetch-site`).toBe(403);
    }
  });

  it("treats NODE_ENV=production as secure cookie env unless ALLOW_INSECURE_LOCAL_HTTP=true", () => {
    const mutableEnv = process.env as Record<string, string | undefined>;
    delete mutableEnv.NEXTAUTH_URL;
    delete mutableEnv.NEXT_PUBLIC_APP_URL;
    delete mutableEnv.VERCEL_URL;
    delete mutableEnv.VERCEL;
    delete mutableEnv.FORCE_SECURE_COOKIES;
    delete mutableEnv.ALLOW_INSECURE_LOCAL_HTTP;

    mutableEnv.NODE_ENV = "production";
    expect(isSecureCookieEnvironment()).toBe(true);

    mutableEnv.ALLOW_INSECURE_LOCAL_HTTP = "true";
    expect(isSecureCookieEnvironment()).toBe(false);

    mutableEnv.NODE_ENV = "development";
    delete mutableEnv.ALLOW_INSECURE_LOCAL_HTTP;
    expect(isSecureCookieEnvironment()).toBe(false);

    mutableEnv.NEXT_PUBLIC_APP_URL = "https://anlinks.dev";
    expect(isSecureCookieEnvironment()).toBe(true);
    delete mutableEnv.NEXT_PUBLIC_APP_URL;

    mutableEnv.VERCEL_URL = "https://preview.anlinks.dev";
    expect(isSecureCookieEnvironment()).toBe(true);
  });
});
