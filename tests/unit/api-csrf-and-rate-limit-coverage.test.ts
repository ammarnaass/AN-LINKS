import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

const {
  mockGetServerSession,
  mockGetToken,
  mockGetServerAuthStatus,
  mockRequireAdminSession,
  mockPrisma,
  mockFetchSocialCounter,
  mockRevokeAllOtherSessions,
  mockRevokeUserSession,
  mockUpdatePayoutProfile,
  mockSendTransactionalEmail,
} = vi.hoisted(() => ({
  mockGetServerSession: vi.fn(),
  mockGetToken: vi.fn(),
  mockGetServerAuthStatus: vi.fn(),
  mockRequireAdminSession: vi.fn(),
  mockFetchSocialCounter: vi.fn(),
  mockRevokeAllOtherSessions: vi.fn(),
  mockRevokeUserSession: vi.fn(),
  mockUpdatePayoutProfile: vi.fn(),
  mockSendTransactionalEmail: vi.fn(),
  mockPrisma: {
    promotionCoupon: { findUnique: vi.fn(), create: vi.fn() },
    subscriptionPlan: { findUnique: vi.fn(), findFirst: vi.fn() },
    paymentGateway: { findFirst: vi.fn(), findUnique: vi.fn() },
    currencyConfig: { findUnique: vi.fn() },
    financialInvoice: { create: vi.fn(), findFirst: vi.fn() },
    userSubscription: { findFirst: vi.fn(), upsert: vi.fn() },
    user: { findUnique: vi.fn(), update: vi.fn() },
    creatorSubscriber: { count: vi.fn(), findMany: vi.fn() },
    newsletterBroadcast: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
    payoutRequest: { findMany: vi.fn(), findUnique: vi.fn() },
    affiliateProgram: { findUnique: vi.fn(), upsert: vi.fn() },
    creatorProfile: { findUnique: vi.fn() },
    profile: { findUnique: vi.fn(), update: vi.fn() },
  },
}));

vi.mock("next-auth", () => ({ getServerSession: mockGetServerSession }));
vi.mock("next-auth/jwt", () => ({ getToken: mockGetToken }));
vi.mock("@/features/auth/server/session-guard", () => ({
  getServerAuthStatus: mockGetServerAuthStatus,
}));
vi.mock("@/features/admin/server/admin.guard", () => ({
  requireAdminSession: mockRequireAdminSession,
}));
vi.mock("@/shared/db", () => ({ prisma: mockPrisma }));
vi.mock("@/features/bio/server/social-counter.service", () => ({
  fetchSocialCounter: mockFetchSocialCounter,
}));
vi.mock("@/features/auth/server/session.service", () => ({
  revokeAllOtherSessions: mockRevokeAllOtherSessions,
  revokeUserSession: mockRevokeUserSession,
}));
vi.mock("@/features/settings/server/payouts.service", () => ({
  getPayoutProfile: vi.fn(),
  updatePayoutProfile: mockUpdatePayoutProfile,
  getPayoutBalance: vi.fn(),
  requestPayout: vi.fn(),
  getPayoutHistory: vi.fn(),
}));
vi.mock("@/shared/lib/mailer", () => ({
  sendTransactionalEmail: mockSendTransactionalEmail,
}));
vi.mock("@/features/ai/server/ai-copilot.service", () => ({
  readAiPrefsAndCheckQuota: vi.fn().mockResolvedValue({ allowed: true, dailyLimit: 50, prefs: {} }),
  recordAiUsage: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@/features/ai/server/ai-product-copilot.service", () => ({
  generateProductBlueprint: vi.fn().mockResolvedValue({ title: "Blueprint", chapters: [{ title: "1" }] }),
  publishAiProductDirectly: vi.fn(),
}));

import { middleware } from "@/middleware";
import { resetRateLimitStore } from "@/shared/lib/rate-limiter";
import { POST as payoutsPost } from "@/app/api/settings/payouts/route";
import { POST as subscriptionPost } from "@/app/api/settings/subscription/route";
import {
  POST as customDomainPost,
  PUT as customDomainPut,
  DELETE as customDomainDelete,
} from "@/app/api/profile/custom-domain/route";
import { POST as webhooksPost } from "@/app/api/settings/webhooks/route";
import { POST as recoveryPost } from "@/app/api/orders/recovery/route";
import { POST as broadcastPost } from "@/app/api/settings/newsletter/broadcast/route";
import { POST as vaultUploadPost } from "@/app/api/products/vault/upload/route";
import {
  POST as nfcOrdersPost,
  DELETE as nfcOrdersDelete,
} from "@/app/api/nfc-card/orders/route";
import { PUT as nfcCardPut } from "@/app/api/nfc-card/route";
import { POST as claimPost } from "@/app/api/bio/[username]/checkout/claim/route";
import { POST as reviewsPost } from "@/app/api/bio/[username]/reviews/route";
import { POST as resendVerificationPost } from "@/app/api/auth/resend-verification/route";
import { POST as validateCouponPost } from "@/app/api/subscriptions/validate-coupon/route";
import { POST as subCheckoutPost } from "@/app/api/subscriptions/checkout/route";
import { GET as socialCounterGet } from "@/app/api/bio/social-counter/route";
import { POST as aiGeneratePost } from "@/app/api/products/ai-generate/route";
import { DELETE as sessionDelete } from "@/app/api/auth/sessions/[id]/route";
import { POST as revokeOthersPost } from "@/app/api/auth/sessions/revoke-others/route";
import { POST as paymentsWebhookPost } from "@/app/api/payments/webhook/[gateway]/route";
import { POST as subWebhookPost } from "@/app/api/subscriptions/webhooks/[gateway]/route";
import { PATCH as adminPayoutsPatch } from "@/app/api/admin/payouts/route";
import { POST as adminNewsletterPost } from "@/app/api/admin/newsletter/route";
import { POST as adminCouponsPost } from "@/app/api/admin/financials/coupons/route";
import { POST as affiliateProgramPost } from "@/app/api/affiliate/program/route";
import { PUT as settingsTaxPut } from "@/app/api/settings/tax/route";

describe("API CSRF & Rate-Limit Coverage Suite", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimitStore();
    mockGetServerSession.mockResolvedValue({
      user: { id: "user_1", email: "creator@anlinks.dev", role: "USER" },
    });
    mockGetServerAuthStatus.mockResolvedValue({
      isAuthenticated: true,
      sessionToken: "sess_tok_1",
      user: { id: "user_1", email: "creator@anlinks.dev", role: "USER" },
    });
    mockRequireAdminSession.mockResolvedValue({
      authorized: true,
      user: { id: "admin_1", role: "ADMIN" },
    });
    mockGetToken.mockResolvedValue({
      id: "user_1",
      role: "ADMIN",
      sessionToken: "sess_tok_1",
      revoked: false,
    });
  });

  afterEach(() => {
    resetRateLimitStore();
  });

  it("blocks cross-site mutations in middleware across creator, public, and admin APIs while exempting signed webhooks/cron/callbacks", async () => {
    const blockedRoutes = [
      { method: "POST", path: "/api/settings/payouts" },
      { method: "POST", path: "/api/settings/subscription" },
      { method: "POST", path: "/api/profile/custom-domain" },
      { method: "PUT", path: "/api/profile/custom-domain" },
      { method: "DELETE", path: "/api/profile/custom-domain" },
      { method: "POST", path: "/api/settings/webhooks" },
      { method: "POST", path: "/api/orders/recovery" },
      { method: "POST", path: "/api/settings/newsletter/broadcast" },
      { method: "POST", path: "/api/products/vault/upload" },
      { method: "POST", path: "/api/nfc-card/orders" },
      { method: "PUT", path: "/api/nfc-card" },
      { method: "POST", path: "/api/bio/creator1/checkout/claim" },
      { method: "POST", path: "/api/bio/creator1/reviews" },
      { method: "POST", path: "/api/auth/resend-verification" },
      { method: "POST", path: "/api/subscriptions/validate-coupon" },
      { method: "POST", path: "/api/products/ai-generate" },
      { method: "POST", path: "/api/admin/newsletter" },
      { method: "POST", path: "/api/affiliate/program" },
    ];

    for (const route of blockedRoutes) {
      const evilOrigin = await middleware(
        new NextRequest(`https://anlinks.dev${route.path}`, {
          method: route.method,
          headers: { host: "anlinks.dev", origin: "https://evil.example" },
        })
      );
      expect(evilOrigin.status, `middleware origin ${route.method} ${route.path}`).toBe(403);

      const crossSite = await middleware(
        new NextRequest(`https://anlinks.dev${route.path}`, {
          method: route.method,
          headers: { host: "anlinks.dev", "sec-fetch-site": "cross-site" },
        })
      );
      expect(crossSite.status, `middleware sec-fetch-site ${route.method} ${route.path}`).toBe(403);

      const evilReferer = await middleware(
        new NextRequest(`https://anlinks.dev${route.path}`, {
          method: route.method,
          headers: { host: "anlinks.dev", referer: "https://evil.example/form.html" },
        })
      );
      expect(evilReferer.status, `middleware referer ${route.method} ${route.path}`).toBe(403);
    }

    const sameOrigin = await middleware(
      new NextRequest("https://anlinks.dev/api/settings/payouts", {
        method: "POST",
        headers: {
          host: "anlinks.dev",
          origin: "https://anlinks.dev",
          "sec-fetch-site": "same-origin",
        },
      })
    );
    expect(sameOrigin.status).not.toBe(403);

    const exemptRoutes = [
      { method: "POST", path: "/api/payments/webhook/stripe" },
      { method: "POST", path: "/api/subscriptions/webhooks/moyasar" },
      { method: "POST", path: "/api/webhooks/social-commerce/instagram" },
      { method: "POST", path: "/api/cron/dispatch-webhooks" },
      { method: "POST", path: "/api/auth/callback/apple" },
      { method: "POST", path: "/api/newsletter/unsubscribe?email=a@b.com&sig=hmac123" },
      { method: "POST", path: "/api/bio/creator1/unsubscribe?email=a@b.com&sig=hmac123" },
    ];

    for (const exempt of exemptRoutes) {
      const res = await middleware(
        new NextRequest(`https://anlinks.dev${exempt.path}`, {
          method: exempt.method,
          headers: {
            host: "anlinks.dev",
            origin: "https://psp.example",
            "sec-fetch-site": "cross-site",
          },
        })
      );
      expect(res.status, `middleware exempt ${exempt.path}`).not.toBe(403);
    }
  });

  it("blocks cross-site Origin and Sec-Fetch-Site directly inside all listed route handlers (HTTP 403)", async () => {
    const userCtx = { params: Promise.resolve({ username: "creator1" }) };
    const idCtx = { params: Promise.resolve({ id: "sess_1" }) };

    const targets: Array<{
      name: string;
      method: string;
      url: string;
      call: (req: NextRequest) => Promise<Response>;
    }> = [
      { name: "settings/payouts POST", method: "POST", url: "https://anlinks.dev/api/settings/payouts", call: (r) => payoutsPost(r) },
      { name: "settings/subscription POST", method: "POST", url: "https://anlinks.dev/api/settings/subscription", call: (r) => subscriptionPost(r) },
      { name: "profile/custom-domain POST", method: "POST", url: "https://anlinks.dev/api/profile/custom-domain", call: (r) => customDomainPost(r) },
      { name: "profile/custom-domain PUT", method: "PUT", url: "https://anlinks.dev/api/profile/custom-domain", call: (r) => customDomainPut(r) },
      { name: "profile/custom-domain DELETE", method: "DELETE", url: "https://anlinks.dev/api/profile/custom-domain", call: (r) => customDomainDelete(r) },
      { name: "settings/webhooks POST", method: "POST", url: "https://anlinks.dev/api/settings/webhooks", call: (r) => webhooksPost(r) },
      { name: "orders/recovery POST", method: "POST", url: "https://anlinks.dev/api/orders/recovery", call: (r) => recoveryPost(r) },
      { name: "settings/newsletter/broadcast POST", method: "POST", url: "https://anlinks.dev/api/settings/newsletter/broadcast", call: (r) => broadcastPost(r) },
      { name: "products/vault/upload POST", method: "POST", url: "https://anlinks.dev/api/products/vault/upload", call: (r) => vaultUploadPost(r) },
      { name: "nfc-card/orders POST", method: "POST", url: "https://anlinks.dev/api/nfc-card/orders", call: (r) => nfcOrdersPost(r) },
      { name: "nfc-card/orders DELETE", method: "DELETE", url: "https://anlinks.dev/api/nfc-card/orders?id=o1", call: (r) => nfcOrdersDelete(r) },
      { name: "nfc-card PUT", method: "PUT", url: "https://anlinks.dev/api/nfc-card", call: (r) => nfcCardPut(r) },
      { name: "bio/checkout/claim POST", method: "POST", url: "https://anlinks.dev/api/bio/creator1/checkout/claim", call: (r) => claimPost(r, userCtx) },
      { name: "bio/reviews POST", method: "POST", url: "https://anlinks.dev/api/bio/creator1/reviews", call: (r) => reviewsPost(r, userCtx) },
      { name: "auth/resend-verification POST", method: "POST", url: "https://anlinks.dev/api/auth/resend-verification", call: (r) => resendVerificationPost(r) },
      { name: "subscriptions/validate-coupon POST", method: "POST", url: "https://anlinks.dev/api/subscriptions/validate-coupon", call: (r) => validateCouponPost(r) },
      { name: "products/ai-generate POST", method: "POST", url: "https://anlinks.dev/api/products/ai-generate", call: (r) => aiGeneratePost(r) },
      { name: "auth/sessions/[id] DELETE", method: "DELETE", url: "https://anlinks.dev/api/auth/sessions/sess_1", call: (r) => sessionDelete(r, idCtx) },
      { name: "auth/sessions/revoke-others POST", method: "POST", url: "https://anlinks.dev/api/auth/sessions/revoke-others", call: (r) => revokeOthersPost(r) },
      { name: "admin/newsletter POST", method: "POST", url: "https://anlinks.dev/api/admin/newsletter", call: (r) => adminNewsletterPost(r) },
      { name: "admin/financials/coupons POST", method: "POST", url: "https://anlinks.dev/api/admin/financials/coupons", call: (r) => adminCouponsPost(r) },
      { name: "affiliate/program POST", method: "POST", url: "https://anlinks.dev/api/affiliate/program", call: (r) => affiliateProgramPost(r) },
      { name: "settings/tax PUT", method: "PUT", url: "https://anlinks.dev/api/settings/tax", call: (r) => settingsTaxPut(r) },
    ];

    for (const target of targets) {
      const originRes = await target.call(
        new NextRequest(target.url, {
          method: target.method,
          headers: { host: "anlinks.dev", origin: "https://evil.example" },
        })
      );
      expect(originRes.status, `${target.name} origin`).toBe(403);

      const secRes = await target.call(
        new NextRequest(target.url, {
          method: target.method,
          headers: { host: "anlinks.dev", "sec-fetch-site": "cross-site" },
        })
      );
      expect(secRes.status, `${target.name} sec-fetch-site`).toBe(403);
    }
  });

  it("enforces HTTP 429 rate limiting across unthrottled public, AI, session, payout, broadcast, and webhook routes", async () => {
    mockPrisma.promotionCoupon.findUnique.mockResolvedValue(null);
    mockPrisma.subscriptionPlan.findUnique.mockResolvedValue(null);
    mockFetchSocialCounter.mockResolvedValue({ platform: "youtube", handle: "test", followers: 100 });
    mockRevokeAllOtherSessions.mockResolvedValue(1);
    mockRevokeUserSession.mockResolvedValue(true);
    mockSendTransactionalEmail.mockResolvedValue({ sent: true });
    mockPrisma.user.findUnique.mockResolvedValue({
      email: "creator@anlinks.dev",
      username: "creator1",
      profile: { displayName: "Creator" },
    });
    mockPrisma.paymentGateway.findUnique.mockResolvedValue(null);
    mockPrisma.financialInvoice.findFirst.mockResolvedValue(null);
    mockPrisma.payoutRequest.findUnique.mockResolvedValue(null);

    const expectEventually429 = async (
      name: string,
      maxCalls: number,
      makeReq: () => Promise<Response>
    ) => {
      let hit429 = false;
      for (let i = 0; i < maxCalls; i++) {
        const res = await makeReq();
        if (res.status === 429) {
          hit429 = true;
          expect(res.headers.get("Retry-After")).toBeTruthy();
          break;
        }
      }
      expect(hit429, `${name} should return 429 within ${maxCalls} rapid calls`).toBe(true);
    };

    await expectEventually429("subscriptions/validate-coupon", 30, () =>
      validateCouponPost(
        new NextRequest("https://anlinks.dev/api/subscriptions/validate-coupon", {
          method: "POST",
          headers: { "x-forwarded-for": "198.51.100.10" },
          body: JSON.stringify({ code: "SAVE10" }),
        })
      )
    );

    await expectEventually429("subscriptions/checkout", 25, () =>
      subCheckoutPost(
        new NextRequest("https://anlinks.dev/api/subscriptions/checkout", {
          method: "POST",
          headers: { "x-forwarded-for": "198.51.100.11" },
          body: JSON.stringify({ planId: "missing" }),
        })
      )
    );

    await expectEventually429("settings/payouts", 25, () =>
      payoutsPost(
        new NextRequest("https://anlinks.dev/api/settings/payouts", {
          method: "POST",
          headers: { "x-forwarded-for": "198.51.100.12" },
          body: JSON.stringify({ action: "invalid" }),
        })
      )
    );

    await expectEventually429("bio/social-counter", 45, () =>
      socialCounterGet(
        new NextRequest("https://anlinks.dev/api/bio/social-counter?platform=youtube&handle=mkbhd", {
          headers: { "x-forwarded-for": "198.51.100.13" },
        })
      )
    );

    await expectEventually429("auth/sessions/revoke-others", 15, () =>
      revokeOthersPost(
        new NextRequest("https://anlinks.dev/api/auth/sessions/revoke-others", {
          method: "POST",
          headers: { "x-forwarded-for": "198.51.100.14" },
        })
      )
    );

    await expectEventually429("auth/sessions/[id]", 30, () =>
      sessionDelete(
        new NextRequest("https://anlinks.dev/api/auth/sessions/sess_1", {
          method: "DELETE",
          headers: { "x-forwarded-for": "198.51.100.15" },
        }),
        { params: Promise.resolve({ id: "sess_1" }) }
      )
    );

    await expectEventually429("products/ai-generate", 20, () =>
      aiGeneratePost(
        new NextRequest("https://anlinks.dev/api/products/ai-generate", {
          method: "POST",
          headers: { "x-forwarded-for": "198.51.100.16" },
          body: JSON.stringify({ topic: "Digital Guide" }),
        })
      )
    );

    await expectEventually429("settings/newsletter/broadcast", 20, () =>
      broadcastPost(
        new NextRequest("https://anlinks.dev/api/settings/newsletter/broadcast", {
          method: "POST",
          headers: { "x-forwarded-for": "198.51.100.17" },
          body: JSON.stringify({ subject: "Hi", content: "Body", testOnly: true }),
        })
      )
    );

    await expectEventually429("payments/webhook/[gateway]", 80, () =>
      paymentsWebhookPost(
        new NextRequest("https://anlinks.dev/api/payments/webhook/stripe", {
          method: "POST",
          headers: { "x-forwarded-for": "198.51.100.18" },
          body: JSON.stringify({}),
        }),
        { params: Promise.resolve({ gateway: "stripe" }) }
      )
    );

    await expectEventually429("subscriptions/webhooks/[gateway]", 80, () =>
      subWebhookPost(
        new NextRequest("https://anlinks.dev/api/subscriptions/webhooks/stripe", {
          method: "POST",
          headers: { "x-forwarded-for": "198.51.100.19" },
          body: JSON.stringify({}),
        }),
        { params: Promise.resolve({ gateway: "stripe" }) }
      )
    );

    await expectEventually429("admin/payouts", 30, () =>
      adminPayoutsPatch(
        new NextRequest("https://anlinks.dev/api/admin/payouts", {
          method: "PATCH",
          headers: { "x-forwarded-for": "198.51.100.20" },
          body: JSON.stringify({ payoutId: "p1", action: "APPROVE" }),
        })
      )
    );
  });
});
