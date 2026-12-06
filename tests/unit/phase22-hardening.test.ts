import crypto from "node:crypto";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

vi.mock("next-auth", () => ({
  getServerSession: vi.fn(),
}));

vi.mock("@/shared/lib/rate-limiter", () => ({
  enforceRateLimitAsync: vi.fn().mockResolvedValue(null),
}));

vi.mock("@/features/analytics/server", () => ({
  recordPageView: vi.fn().mockResolvedValue(undefined),
  shouldCountClick: vi.fn().mockReturnValue(true),
}));

vi.mock("@/features/social-commerce/server/social-autodm.service", () => ({
  dispatchAutoDmEvent: vi.fn().mockResolvedValue({ matched: 1 }),
}));

vi.mock("@/features/notifications/server/web-push.service", () => ({
  notifyNewAffiliateCommission: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/shared/db", () => {
  const mockPrisma: Record<string, any> = {
    digitalOrder: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      aggregate: vi.fn(),
    },
    digitalProduct: { findFirst: vi.fn(), findUnique: vi.fn() },
    consultationService: { findFirst: vi.fn() },
    appointmentBooking: { findMany: vi.fn().mockResolvedValue([]) },
    user: { findUnique: vi.fn(), updateMany: vi.fn() },
    userSubscription: { findFirst: vi.fn().mockResolvedValue(null) },
    payoutRequest: { findMany: vi.fn() },
    affiliateCommissionLog: { aggregate: vi.fn().mockResolvedValue({ _sum: { commissionAmount: 0 } }) },
    creatorAffiliateProgram: { findUnique: vi.fn(), create: vi.fn() },
    affiliateLink: { findUnique: vi.fn(), create: vi.fn() },
    creatorLedgerEntry: { findMany: vi.fn() },
    currencyConfig: { findMany: vi.fn() },
    nfcCard: { findUnique: vi.fn() },
    creatorSubscriber: { updateMany: vi.fn() },
    subscriptionPlan: { findMany: vi.fn() },
    $transaction: vi.fn(async (arg: any) => (Array.isArray(arg) ? Promise.all(arg) : arg(mockPrisma))),
  };
  return { prisma: mockPrisma };
});

import { getServerSession } from "next-auth";
import { prisma } from "@/shared/db";
import * as socialWebhookRoute from "@/app/api/webhooks/social-commerce/[platform]/route";
import * as claimRoute from "@/app/api/bio/[username]/checkout/claim/route";
import * as affLinksRoute from "@/app/api/affiliate/links/route";
import * as nfcScanRoute from "@/app/nfc/[code]/route";
import * as unsubRoute from "@/app/api/newsletter/unsubscribe/route";
import { createUnsubscribeSignature } from "@/shared/lib/html-escape";
import { computeBalanceWithDb } from "@/features/settings/server/payout-balance.helper";
import { getAdminPlans } from "@/features/admin/server/financials/plans.service";
import { buildVCardPayload } from "@/features/nfc-card/utils/vcard";

describe("Phase 22 Security, Currency Math, Entitlements & Admin Quotas Hardening", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getServerSession).mockResolvedValue(null);
  });

  it("blocks social-commerce webhook GET fallback without env secret and rejects invalid POST signatures", async () => {
    const oldVerify = process.env.META_WEBHOOK_VERIFY_TOKEN;
    const oldSecret = process.env.META_APP_SECRET;
    delete process.env.META_WEBHOOK_VERIFY_TOKEN;
    process.env.META_APP_SECRET = "meta_secret_123";

    const getRes = await socialWebhookRoute.GET(
      new NextRequest("http://localhost:3000/api/webhooks/social-commerce/instagram?hub.mode=subscribe&hub.verify_token=anlinks_verify_social"),
      { params: Promise.resolve({ platform: "instagram" }) }
    );
    expect(getRes.status).toBe(503);

    const badPost = new NextRequest("http://localhost:3000/api/webhooks/social-commerce/instagram", {
      method: "POST",
      headers: { "x-hub-signature-256": "sha256=deadbeef" },
      body: JSON.stringify({ userId: "u1", commentText: "hi", commenterHandle: "bob" }),
    });
    const badRes = await socialWebhookRoute.POST(badPost, { params: Promise.resolve({ platform: "instagram" }) });
    expect(badRes.status).toBe(401);

    const payload = JSON.stringify({ userId: "u1", commentText: "hi", commenterHandle: "bob" });
    const sig = "sha256=" + crypto.createHmac("sha256", "meta_secret_123").update(payload).digest("hex");
    const goodPost = new NextRequest("http://localhost:3000/api/webhooks/social-commerce/instagram", {
      method: "POST",
      headers: { "x-hub-signature-256": sig },
      body: payload,
    });
    const goodRes = await socialWebhookRoute.POST(goodPost, { params: Promise.resolve({ platform: "instagram" }) });
    expect(goodRes.status).toBe(200);

    if (oldVerify !== undefined) process.env.META_WEBHOOK_VERIFY_TOKEN = oldVerify;
    if (oldSecret !== undefined) process.env.META_APP_SECRET = oldSecret;
    else delete process.env.META_APP_SECRET;
  });

  it("claim route accepts COMPLETED orders and never exposes raw LOCKED_MEDIA fileUrl in bumpItems", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({ id: "cr_1" } as any);
    vi.mocked(prisma.digitalOrder.findFirst).mockResolvedValueOnce({
      id: "ord_comp",
      productId: "p_main",
      buyerEmail: "buyer@example.com",
      status: "COMPLETED",
      deliveryUrl: null,
      product: { productType: "DIGITAL", vaultAssetKey: null, fileUrl: "/api/products/p_main/guide" },
    } as any);
    vi.mocked(prisma.digitalOrder.findMany).mockResolvedValueOnce([
      {
        id: "ord_bump",
        productId: "p_locked",
        amount: 20,
        deliveryUrl: null,
        product: { title: "Secret Bump", productType: "LOCKED_MEDIA", vaultAssetKey: null, fileUrl: "https://secret.cdn/video.mp4" },
      },
    ] as any);

    const req = new NextRequest("http://localhost:3000/api/bio/creator/checkout/claim", {
      method: "POST",
      body: JSON.stringify({ ref: "ord_comp", email: "buyer@example.com" }),
    });
    const res = await claimRoute.POST(req, { params: Promise.resolve({ username: "creator" }) });
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.pending).toBe(false);
    expect(json.deliveryUrl).toContain("/api/products/p_main/guide?token=");
    expect(json.bumpItems[0].deliveryUrl).toBeNull();
  });

  it("prevents external affiliates from setting customRate on POST /api/affiliate/links", async () => {
    vi.mocked(getServerSession).mockResolvedValueOnce({ user: { id: "aff_user_1" } } as any);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({ id: "creator_1", username: "ahmed" } as any);
    vi.mocked(prisma.creatorAffiliateProgram.findUnique).mockResolvedValueOnce({
      id: "prog_1",
      userId: "creator_1",
      isEnabled: true,
      defaultCommissionRate: 20,
      cookieDurationDays: 30,
      allowSelfReferrals: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as any);
    vi.mocked(prisma.affiliateLink.findUnique).mockResolvedValueOnce(null);
    (vi.mocked(prisma.affiliateLink.create) as any).mockImplementationOnce(async ({ data }: any) => ({
      id: "link_new",
      ...data,
      createdAt: new Date(),
      updatedAt: new Date(),
    }));

    const req = new NextRequest("http://localhost:3000/api/affiliate/links", {
      method: "POST",
      body: JSON.stringify({
        creatorUsername: "ahmed",
        affiliateCode: "HACK999",
        customRate: 1000,
      }),
    });
    const res = await affLinksRoute.POST(req);
    const json = await res.json();
    expect(res.status).toBe(201);
    expect(json.link.customRate).toBeNull();
  });

  it("converts non-SAR balances correctly, counts PROCESSING payouts, and applies affiliate deductions", async () => {
    vi.mocked(prisma.digitalOrder.findMany).mockResolvedValueOnce([
      { amount: 100, creatorNetAmount: 90, currency: "USD" },
    ] as any);
    vi.mocked(prisma.payoutRequest.findMany).mockResolvedValueOnce([
      { id: "p_proc", amount: 50, status: "PROCESSING" },
    ] as any);
    vi.mocked(prisma.creatorLedgerEntry.findMany).mockResolvedValueOnce([
      { type: "DEBIT", sourceType: "AFFILIATE_COMMISSION_DEDUCTION", sourceId: "ord_1", amount: 25, currency: "SAR" },
    ] as any);
    vi.mocked(prisma.currencyConfig.findMany).mockResolvedValueOnce([
      { code: "SAR", exchangeRateToUSD: 3.75 },
      { code: "USD", exchangeRateToUSD: 1.0 },
    ] as any);

    const bal = await computeBalanceWithDb(prisma, "cr_1");
    expect(bal.grossSales).toBe(375);
    expect(bal.storeNetEarnings).toBe(337.5);
    expect(bal.pendingWithdrawal).toBe(50);
    expect(bal.availableBalance).toBe(262.5);
  });

  it("escapes XSS cardTitle on disabled NFC route and strips CRLF control chars in vCard", async () => {
    vi.mocked(prisma.nfcCard.findUnique).mockResolvedValueOnce({
      id: "nfc_1",
      cardCode: "abc",
      isEnabled: false,
      cardTitle: '<script>alert(1)</script>',
      user: { username: "bob", isSuspended: false, profile: null },
    } as any);

    const req = new NextRequest("http://localhost:3000/nfc/abc", {
      headers: { host: "evil.com" },
    });
    const res = await nfcScanRoute.GET(req, { params: Promise.resolve({ code: "abc" }) });
    const html = await res.text();
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");

    const vcf = buildVCardPayload({
      fullName: "Test User",
      phone: "0500000000\r\nURL:https://evil.com",
      email: "a@b.com\nTITLE:Hacked",
      profileUrl: "https://anlinks.dev/test",
    });
    expect(vcf).not.toContain("\nURL:https://evil.com");
    expect(vcf).not.toContain("\nTITLE:Hacked");
  });

  it("unsubscribes landing_footer rows safely with escaped email and preserves all plan quota toggles", async () => {
    const email = "landing@example.com";
    const sig = createUnsubscribeSignature("platform", email);
    const req = new NextRequest(
      `http://localhost:3000/api/newsletter/unsubscribe?email=${encodeURIComponent(email)}&sig=${encodeURIComponent(sig)}`
    );
    const res = await unsubRoute.GET(req);
    expect(res.status).toBe(200);
    expect(prisma.creatorSubscriber.updateMany).toHaveBeenCalledWith({
      where: { email },
      data: { status: "UNSUBSCRIBED" },
    });

    vi.mocked(prisma.subscriptionPlan.findMany).mockResolvedValueOnce([
      {
        id: "plan_1",
        slug: "pro",
        nameAr: "Pro",
        nameEn: "Pro",
        descriptionAr: null,
        badgeAr: null,
        isActive: true,
        sortOrder: 1,
        prices: [],
        quotas: {
          maxLinks: 100,
          allowCustomDomain: true,
          allowRemoveBranding: true,
          allowAdvancedThemes: true,
          allowDetailedAnalytics: true,
          allowPrioritySupport: true,
          customCssAllowed: true,
          storeCommissionRate: 2.5,
          allowAppointments: true,
          allowOutgoingWebhooks: true,
          allowAiCopilot: true,
        },
        _count: { subscriptions: 5 },
      },
    ] as any);
    const plans = await getAdminPlans();
    expect(plans[0].quotas.allowAiCopilot).toBe(true);
    expect(plans[0].quotas.allowOutgoingWebhooks).toBe(true);
    expect(plans[0].quotas.allowAppointments).toBe(true);
  });
});
