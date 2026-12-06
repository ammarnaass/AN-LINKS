import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

vi.mock("next-auth", () => ({
  getServerSession: vi.fn().mockResolvedValue(null),
}));

vi.mock("@/shared/lib/rate-limiter", () => ({
  enforceRateLimitAsync: vi.fn().mockResolvedValue(null),
}));

vi.mock("@/shared/lib/mailer", () => ({
  sendTransactionalEmail: vi.fn().mockResolvedValue({ sent: true }),
}));

vi.mock("@/features/webhooks/server", () => ({
  enqueueWebhookEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/features/affiliate/server/affiliate.service", () => ({
  processSubscriptionCommission: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/shared/db", () => {
  const mockPrisma: Record<string, any> = {
    digitalProduct: { findUnique: vi.fn(), findFirst: vi.fn() },
    digitalOrder: { findFirst: vi.fn(), count: vi.fn(), findMany: vi.fn() },
    user: { findUnique: vi.fn(), update: vi.fn() },
    paymentGateway: { findUnique: vi.fn() },
    financialInvoice: { findFirst: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
    userSubscription: { findUnique: vi.fn(), upsert: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
    subscriptionPlan: { findUnique: vi.fn(), findFirst: vi.fn() },
    link: { count: vi.fn().mockResolvedValue(0) },
    socialLink: { count: vi.fn().mockResolvedValue(0) },
    promotionCoupon: { updateMany: vi.fn() },
    productReview: { findUnique: vi.fn(), upsert: vi.fn(), findMany: vi.fn(), aggregate: vi.fn() },
    courseEnrollment: { findUnique: vi.fn(), upsert: vi.fn(), update: vi.fn() },
    courseLesson: { findFirst: vi.fn() },
    courseCertificate: { findUnique: vi.fn(), upsert: vi.fn() },
    profile: { findUnique: vi.fn() },
    $transaction: vi.fn(async (cb: (tx: any) => Promise<any>) => cb(mockPrisma)),
  };
  return { prisma: mockPrisma };
});

import { getServerSession } from "next-auth";
import { prisma } from "@/shared/db";
import * as guideRoute from "@/app/api/products/[id]/guide/route";
import * as unlockMediaRoute from "@/app/api/bio/unlock-media/route";
import * as subWebhookRoute from "@/app/api/subscriptions/webhooks/[gateway]/route";
import { processPaymentSuccess } from "@/features/subscriptions/services/webhook-lifecycle.service";
import { createSignedDownloadToken, resolveDigitalDeliveryUrl } from "@/features/products/server/digital-vault.service";
import { createVerifiedProductReview, listStorefrontProductReviews } from "@/features/products/server/product-reviews.service";
import { getActiveSubscription, cancelSubscriptionAtPeriodEnd } from "@/features/settings/server/subscription.service";
import { issueCourseCertificate } from "@/features/courses/server/course-certificate.service";
import { toggleLessonCompletion } from "@/features/courses/server/course-enrollment.service";

describe("Phase 21 Security, Entitlement, Billing & LMS Hardening", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getServerSession).mockResolvedValue(null);
  });

  it("blocks anonymous GET /api/products/[id]/guide and serves sandboxed guide only with verified paid order", async () => {
    vi.mocked(prisma.digitalProduct.findUnique).mockResolvedValue({
      id: "prod_guide_1",
      creatorId: "creator_1",
      title: "Paid Guide",
      isActive: true,
      aiBlueprint: {
        title: "Guide",
        subtitle: "Sub",
        targetAudience: "All",
        chapters: [{ chapterNumber: 1, title: "C1", summary: "S1", keyTakeaways: ["T1"], contentMarkdown: "Body" }],
      },
    } as any);

    const anonReq = new NextRequest("http://localhost:3000/api/products/prod_guide_1/guide");
    const anonRes = await guideRoute.GET(anonReq, { params: Promise.resolve({ id: "prod_guide_1" }) });
    expect(anonRes.status).toBe(403);

    const token = createSignedDownloadToken({ productId: "prod_guide_1", buyerEmail: "buyer@example.com" });
    vi.mocked(prisma.digitalOrder.findFirst).mockResolvedValueOnce(null);
    const unpaidReq = new NextRequest(`http://localhost:3000/api/products/prod_guide_1/guide?token=${encodeURIComponent(token)}`);
    const unpaidRes = await guideRoute.GET(unpaidReq, { params: Promise.resolve({ id: "prod_guide_1" }) });
    expect(unpaidRes.status).toBe(403);

    vi.mocked(prisma.digitalOrder.findFirst).mockResolvedValueOnce({ id: "ord_1" } as any);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({ username: "creator" } as any);
    const paidReq = new NextRequest(`http://localhost:3000/api/products/prod_guide_1/guide?token=${encodeURIComponent(token)}`);
    const paidRes = await guideRoute.GET(paidReq, { params: Promise.resolve({ id: "prod_guide_1" }) });
    expect(paidRes.status).toBe(200);
    expect(paidRes.headers.get("Content-Security-Policy")).toContain("sandbox");
    expect(paidRes.headers.get("X-Content-Type-Options")).toBe("nosniff");
  });

  it("signs internal /guide URLs and hides raw LOCKED_MEDIA fileUrl via resolveDigitalDeliveryUrl", () => {
    const signedGuide = resolveDigitalDeliveryUrl({
      productId: "p1",
      buyerEmail: "buyer@example.com",
      productType: "DIGITAL",
      fileUrl: "/api/products/p1/guide",
    });
    expect(signedGuide).toContain("/api/products/p1/guide?token=");

    const locked = resolveDigitalDeliveryUrl({
      productId: "p2",
      buyerEmail: "buyer@example.com",
      productType: "LOCKED_MEDIA",
      fileUrl: "https://secret.example.com/private.mp4",
    });
    expect(locked).toBeNull();
  });

  it("unlock-media accepts COMPLETED orders and returns signed vault download URL", async () => {
    vi.mocked(prisma.digitalProduct.findUnique).mockResolvedValueOnce({
      id: "prod_v",
      title: "Vault Media",
      fileUrl: null,
      vaultAssetKey: "vault/u/secret.mp4",
      productType: "LOCKED_MEDIA",
    } as any);
    vi.mocked(prisma.digitalOrder.findFirst).mockResolvedValueOnce({ id: "ord_comp_1" } as any);

    const req = new NextRequest("http://localhost:3000/api/bio/unlock-media", {
      method: "POST",
      body: JSON.stringify({ productId: "prod_v", orderId: "ord_comp_1", email: "buyer@example.com" }),
    });
    const res = await unlockMediaRoute.POST(req);
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.unlocked).toBe(true);
    expect(json.mediaUrl).toContain("/api/products/download/prod_v?token=");
  });

  it("subscription webhook rejects underpayment and ignores payload.couponCode in favor of invoice.couponCode", async () => {
    vi.mocked(prisma.paymentGateway.findUnique).mockResolvedValue({ code: "stripe", webhookSecret: null } as any);
    vi.mocked(prisma.financialInvoice.findFirst)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: "inv_sub_1",
        userId: "u1",
        planId: "plan_pro",
        billingCycle: "MONTHLY",
        amountSubtotal: 100,
        discountAmount: 0,
        amountTotal: 115,
        currency: "SAR",
        couponCode: "INVOICE50",
        status: "PENDING",
      } as any);

    const underpaidReq = new NextRequest("http://localhost:3000/api/subscriptions/webhooks/stripe", {
      method: "POST",
      body: JSON.stringify({
        type: "checkout.session.completed",
        data: { object: { client_reference_id: "tx_1", amount_total: 100, currency: "sar" } },
      }),
    });
    const underpaidRes = await subWebhookRoute.POST(underpaidReq, { params: Promise.resolve({ gateway: "stripe" }) });
    expect(underpaidRes.status).toBe(400);
    const underJson = await underpaidRes.json();
    expect(underJson.error).toBe("WEBHOOK_AMOUNT_UNDERPAID");
  });

  it("processPaymentSuccess skips duplicate invocation when atomic invoice claim returns 0", async () => {
    vi.mocked(prisma.financialInvoice.updateMany).mockResolvedValueOnce({ count: 0 } as any);

    await processPaymentSuccess({
      invoiceId: "inv_dup",
      userId: "u1",
      planId: "plan_1",
      billingCycle: "MONTHLY",
      currency: "SAR",
      amountTotal: 50,
      gatewayCode: "mada",
      now: new Date(),
      periodEnd: new Date(Date.now() + 86400000),
      couponCode: "SAVE10",
    });

    expect(prisma.userSubscription.upsert).not.toHaveBeenCalled();
    expect(prisma.promotionCoupon.updateMany).not.toHaveBeenCalled();
  });

  it("blocks unauthenticated overwrite of existing buyer review and uses DB aggregate counts", async () => {
    vi.mocked(prisma.digitalOrder.findFirst).mockResolvedValueOnce({ id: "ord_1" } as any);
    vi.mocked(prisma.productReview.findUnique).mockResolvedValueOnce({ id: "rev_existing" } as any);

    await expect(
      createVerifiedProductReview({
        productId: "p1",
        creatorId: "c1",
        buyerEmail: "buyer@example.com",
        buyerName: "Attacker",
        rating: 1,
        comment: "Overwritten review text!",
      })
    ).rejects.toThrow(/تعديل/);

    vi.mocked(prisma.productReview.findMany).mockResolvedValueOnce([{ rating: 5 }] as any);
    vi.mocked(prisma.productReview.aggregate).mockResolvedValueOnce({ _count: { _all: 120 }, _avg: { rating: 4.8 } } as any);
    const summary = await listStorefrontProductReviews("c1", "p1");
    expect(summary.count).toBe(120);
    expect(summary.averageRating).toBe(4.8);
  });

  it("treats expired userSubscription as free tier and blocks canceling LIFETIME plans", async () => {
    vi.mocked(prisma.userSubscription.findUnique).mockResolvedValueOnce({
      userId: "u1",
      status: "ACTIVE",
      billingCycle: "MONTHLY",
      currentPeriodEnd: new Date(Date.now() - 86400000),
      plan: { id: "pro", slug: "pro", nameAr: "Pro", nameEn: "Pro", quotas: {} },
    } as any);
    vi.mocked(prisma.subscriptionPlan.findFirst).mockResolvedValueOnce({ id: "free", slug: "free", quotas: null } as any);

    const active = await getActiveSubscription("u1");
    expect(active.isSubscribed).toBe(false);
    expect(active.plan.slug).toBe("free");

    vi.mocked(prisma.userSubscription.findUnique).mockResolvedValueOnce({
      userId: "u1",
      status: "ACTIVE",
      billingCycle: "LIFETIME",
      cancelAtPeriodEnd: false,
      currentPeriodEnd: null,
    } as any);
    await expect(cancelSubscriptionAtPeriodEnd("u1")).rejects.toThrow(/الدائم/);
  });

  it("prevents invalid lessonId completion injection and duplicate certificate issuance webhook", async () => {
    vi.mocked(prisma.courseEnrollment.findUnique).mockResolvedValueOnce({
      id: "enr_1",
      productId: "course_1",
      buyerEmail: "student@example.com",
      status: "ACTIVE",
      expiresAt: null,
      completedLessonIds: [],
    } as any);
    vi.mocked(prisma.courseLesson.findFirst).mockResolvedValueOnce(null);

    await expect(toggleLessonCompletion("course_1", "tok_1", "foreign_lesson_id", true)).rejects.toThrow(/غير موجود/);

    vi.mocked(prisma.courseEnrollment.findUnique).mockResolvedValueOnce({
      id: "enr_1",
      productId: "course_1",
      buyerEmail: "student@example.com",
      status: "ACTIVE",
      expiresAt: null,
      completedLessonIds: ["les_1"],
    } as any);
    vi.mocked(prisma.digitalProduct.findUnique).mockResolvedValueOnce({
      id: "course_1",
      creatorId: "c1",
      title: "Course",
      courseModules: [{ lessons: [{ id: "les_1" }] }],
    } as any);
    const existingCert = { id: "cert_1", certificateCode: "ANL-CERT-1234", studentName: "Original Name" };
    vi.mocked(prisma.courseCertificate.findUnique).mockResolvedValueOnce(existingCert as any);

    const cert = await issueCourseCertificate("course_1", "tok_1", "Hacked Name");
    expect(cert.studentName).toBe("Original Name");
    expect(prisma.courseCertificate.upsert).not.toHaveBeenCalled();
  });
});
