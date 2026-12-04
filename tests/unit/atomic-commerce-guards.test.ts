import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    user: { findUnique: vi.fn(), update: vi.fn() },
    digitalProduct: { findFirst: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
    digitalOrder: { count: vi.fn(), create: vi.fn() },
    paymentGateway: { findFirst: vi.fn() },
    promotionCoupon: { findUnique: vi.fn(), updateMany: vi.fn() },
    financialInvoice: { count: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
    subscriptionPlan: { findUnique: vi.fn() },
    userSubscription: { upsert: vi.fn(), count: vi.fn() },
    $transaction: vi.fn(async (cb: (tx: any) => Promise<any>) => cb(mockPrisma)),
  },
}));

vi.mock("@/shared/db", () => ({ prisma: mockPrisma }));
vi.mock("@/shared/lib/rate-limiter", () => ({
  enforceRateLimitAsync: vi.fn().mockResolvedValue(null),
}));
vi.mock("@/features/payments/services/psp-adapters.service", () => ({
  createLivePspCheckoutSession: vi.fn().mockResolvedValue({
    ok: true,
    checkoutUrl: "https://psp.example/pay/123",
    providerTxId: "psp_tx_123",
  }),
}));

import { POST as bioCheckoutPost } from "@/app/api/bio/[username]/checkout/route";
import { createLivePspCheckoutSession } from "@/features/payments/services/psp-adapters.service";
import { resolveSubscriptionCouponDiscount } from "@/features/subscriptions/server/subscription-checkout.helper";
import { processPaymentSuccess } from "@/features/subscriptions/services/webhook-lifecycle.service";

describe("Atomic Commerce Guards: Pending Reservations & Subscription Coupons", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("blocks live PSP checkout initiation when salesCount + active recent PENDING orders >= stockLimit", async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: "cr_1",
      isSuspended: false,
      profile: { whatsappAlertsEnabled: false },
    });
    mockPrisma.digitalProduct.findFirst.mockResolvedValueOnce({
      id: "prod_1",
      creatorId: "cr_1",
      title: "Limited Drop",
      price: 100,
      currency: "SAR",
      productType: "DIGITAL",
      isActive: true,
      stockLimit: 3,
      salesCount: 2,
    });
    mockPrisma.digitalOrder.count.mockResolvedValueOnce(1);

    const req = new NextRequest("http://localhost:3000/api/bio/ammar/checkout", {
      method: "POST",
      body: JSON.stringify({
        productId: "prod_1",
        buyerEmail: "buyer@example.com",
        gatewayCode: "moyasar",
      }),
    });
    const res = await bioCheckoutPost(req, { params: Promise.resolve({ username: "ammar" }) });
    expect(res.status).toBe(409);
    expect(createLivePspCheckoutSession).not.toHaveBeenCalled();
  });

  it("rejects subscription coupon when active recent PENDING invoices exhaust maxUsesPerUser", async () => {
    const now = new Date("2026-12-04T12:00:00Z");
    mockPrisma.promotionCoupon.findUnique.mockResolvedValueOnce({
      id: "promo_1",
      code: "ONCE50",
      isActive: true,
      discountType: "PERCENTAGE",
      discountValue: 50,
      maxUses: 100,
      usedCount: 0,
      maxUsesPerUser: 1,
      validFrom: new Date("2026-01-01T00:00:00Z"),
      validUntil: null,
      applicablePlanSlugs: ["pro"],
    });
    mockPrisma.financialInvoice.count.mockResolvedValueOnce(1);

    const res = await resolveSubscriptionCouponDiscount({
      couponCode: "ONCE50",
      userId: "u_1",
      planSlug: "pro",
      amountSubtotal: 100,
      now,
    });

    expect(res.discountAmount).toBe(0);
    expect(res.validCouponCode).toBeUndefined();
    expect(mockPrisma.financialInvoice.count).toHaveBeenCalledWith({
      where: {
        userId: "u_1",
        couponCode: "ONCE50",
        OR: [
          { status: "PAID" },
          { status: "PENDING", createdAt: { gte: new Date(now.getTime() - 15 * 60 * 1000) } },
        ],
      },
    });
  });

  it("uses conditional atomic updateMany for PromotionCoupon in processPaymentSuccess without failing when exhausted", async () => {
    mockPrisma.financialInvoice.updateMany.mockResolvedValueOnce({ count: 1 });
    mockPrisma.subscriptionPlan.findUnique.mockResolvedValueOnce({ id: "plan_pro", slug: "pro" });
    mockPrisma.userSubscription.upsert.mockResolvedValueOnce({ id: "sub_1" });
    mockPrisma.promotionCoupon.findUnique.mockResolvedValueOnce({ maxUses: 5 });
    mockPrisma.promotionCoupon.updateMany.mockResolvedValueOnce({ count: 0 });

    await expect(
      processPaymentSuccess({
        invoiceId: "inv_1",
        userId: "u_1",
        planId: "plan_pro",
        billingCycle: "MONTHLY",
        currency: "SAR",
        amountTotal: 50,
        gatewayCode: "moyasar",
        now: new Date(),
        periodEnd: new Date(Date.now() + 86_400_000),
        couponCode: "LIMITED5",
      })
    ).resolves.toBeUndefined();

    expect(mockPrisma.promotionCoupon.updateMany).toHaveBeenCalledWith({
      where: {
        code: "LIMITED5",
        OR: [{ maxUses: null }, { usedCount: { lt: 5 } }],
      },
      data: { usedCount: { increment: 1 } },
    });
  });
});
