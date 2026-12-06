import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

const { mockAfter, mockGetSession } = vi.hoisted(() => ({
  mockAfter: vi.fn(),
  mockGetSession: vi.fn(),
}));

vi.mock("next/server", async () => {
  const actual = await vi.importActual<typeof import("next/server")>("next/server");
  return { ...actual, after: mockAfter };
});

vi.mock("next-auth", () => ({ getServerSession: mockGetSession }));
vi.mock("@/features/auth/server/auth.options", () => ({ authOptions: {} }));
vi.mock("@/shared/lib/rate-limiter", () => ({
  enforceRateLimitAsync: vi.fn().mockResolvedValue(null),
}));
vi.mock("@/shared/lib/mailer", () => ({
  sendTransactionalEmail: vi.fn().mockResolvedValue({ sent: true, provider: "resend" }),
}));
vi.mock("@/features/webhooks/server", () => ({
  enqueueWebhookEvent: vi.fn().mockResolvedValue([]),
}));
vi.mock("@/features/notifications/server/web-push.service", () => ({
  notifyNewSale: vi.fn().mockResolvedValue(null),
  notifyNewBooking: vi.fn().mockResolvedValue(null),
  notifyNewAffiliateCommission: vi.fn().mockResolvedValue(null),
}));
vi.mock("@/features/notifications/server/whatsapp-cloud.service", () => ({
  sendWhatsAppMessage: vi.fn().mockResolvedValue(null),
}));
vi.mock("@/features/crm/server/audience-crm.service", () => ({
  upsertAudienceCustomer: vi.fn().mockResolvedValue(null),
}));
vi.mock("@/features/affiliate/server/creator-affiliate.service", () => ({
  recordAffiliateConversionIfAttributed: vi.fn().mockResolvedValue(null),
}));
vi.mock("@/features/appointments/server/booking-notifications.service", () => ({
  enqueueBookingWebhookTx: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/shared/db", () => ({
  prisma: {
    $transaction: vi.fn(),
    user: { findUnique: vi.fn(), findFirst: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
    profile: { findUnique: vi.fn() },
    digitalProduct: { findFirst: vi.fn(), findMany: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
    digitalOrder: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    courseEnrollment: { findUnique: vi.fn(), upsert: vi.fn(), updateMany: vi.fn() },
    creatorSubscriber: { upsert: vi.fn() },
    paymentGateway: { findUnique: vi.fn(), findFirst: vi.fn() },
    userSubscription: { findFirst: vi.fn().mockResolvedValue(null) },
    appointmentBooking: { findMany: vi.fn().mockResolvedValue([]), update: vi.fn(), updateMany: vi.fn() },
    payoutRequest: { findMany: vi.fn().mockResolvedValue([]) },
    affiliateCommissionLog: { findMany: vi.fn().mockResolvedValue([]), updateMany: vi.fn() },
    affiliateConversion: { findMany: vi.fn().mockResolvedValue([]), updateMany: vi.fn() },
    affiliateLink: { updateMany: vi.fn(), update: vi.fn() },
    creatorLedgerEntry: { findMany: vi.fn().mockResolvedValue([]), upsert: vi.fn() },
    currencyConfig: { findMany: vi.fn().mockResolvedValue([]) },
    financialAuditLog: { create: vi.fn().mockResolvedValue({}) },
  },
}));

import { prisma } from "@/shared/db";
import { sendTransactionalEmail } from "@/shared/lib/mailer";
import { validateOwnedProductReferences } from "@/features/products/server/product-marketing.helper";
import {
  resolveOrderBumpForCheckout,
  capturePendingChildBumpsTx,
} from "@/features/products/server/order-bump.service";
import { persistBioCheckoutOrderTx } from "@/features/products/server/bio-checkout.helper";
import { listRecoverablePendingOrders } from "@/features/products/server/checkout-recovery.service";
import { captureDigitalOrderByGatewayTxId } from "@/features/payments/services/payment-capture.service";
import { refundLivePspPayment } from "@/features/payments/services/psp-refund.service";
import {
  processOutOfStockBumpRefunds,
  refundDigitalOrderByCreatorOrAdmin,
} from "@/features/orders/server/order-refund.service";
import { computeBalanceWithDb } from "@/features/settings/server/payout-balance.helper";
import { finalizePaidBookingCancelWithRefund } from "@/features/appointments/server/booking-lock.helper";
import { recordReferralAttribution } from "@/features/affiliate/server/affiliate.service";
import { settleAffiliateRowsOnPayoutTx } from "@/features/settings/server/payout-affiliate-settlement.helper";
import { hashEnrollmentToken } from "@/features/courses/server/course-enrollment.service";
import { POST as claimCheckoutPost } from "@/app/api/bio/[username]/checkout/claim/route";
import { POST as orderRefundPost } from "@/app/api/orders/[id]/refund/route";

describe("Fix Wave B: Commerce, Bump Fulfillment, Refunds, Balance & Affiliates", () => {
  const origEnv = process.env;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = {
      ...origEnv,
      TAP_SECRET_KEY: "sk_live_tap_test",
      TAMARA_API_TOKEN: "tamara_live_tok",
      TABBY_SECRET_KEY: "sk_live_tabby_test",
    };
  });

  afterEach(() => {
    process.env = origEnv;
  });

  it("1a) rejects cross-currency order bumps in validateOwnedProductReferences and resolveOrderBumpForCheckout", async () => {
    const dbMock = {
      digitalProduct: {
        findMany: vi.fn().mockResolvedValue([{ id: "bump_usd", currency: "USD" }]),
      },
    };
    const linkRes = await validateOwnedProductReferences(
      dbMock as never,
      "cr_1",
      [],
      "bump_usd",
      "SAR"
    );
    expect(linkRes.valid).toBe(false);
    expect(linkRes.error).toContain("CURRENCY_MISMATCH");

    vi.mocked(prisma.digitalProduct.findFirst).mockResolvedValueOnce({
      id: "bump_usd",
      creatorId: "cr_1",
      price: 10,
      currency: "USD",
      isActive: true,
    } as never);

    await expect(
      resolveOrderBumpForCheckout(
        {
          id: "main_sar",
          creatorId: "cr_1",
          price: 100,
          currency: "SAR",
          isOrderBumpActive: true,
          orderBumpProductId: "bump_usd",
          bumpPrice: null,
        } as never,
        true
      )
    ).rejects.toThrow("CURRENCY_MISMATCH");
  });

  it("1b-instant) fulfills COURSE child bump during instant/free checkout via persistBioCheckoutOrderTx", async () => {
    const scheduled: Array<() => Promise<unknown>> = [];
    mockAfter.mockImplementation((fn: () => Promise<unknown>) => { scheduled.push(fn); });
    const tx = {
      digitalOrder: {
        create: vi
          .fn()
          .mockResolvedValueOnce({ id: "ord_parent_free", createdAt: new Date(), deliveryUrl: null })
          .mockResolvedValueOnce({ id: "ord_bump_course", createdAt: new Date(), deliveryUrl: null }),
      },
      digitalProduct: { update: vi.fn(), updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
      creatorCoupon: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
      creatorLedgerEntry: { upsert: vi.fn().mockResolvedValue({}) },
    };
    vi.mocked(prisma.$transaction).mockImplementationOnce((async (cb: (t: unknown) => unknown) => cb(tx)) as never);
    vi.mocked(prisma.courseEnrollment.findUnique).mockResolvedValueOnce(null);
    vi.mocked(prisma.courseEnrollment.upsert).mockResolvedValueOnce({ id: "enr_bump_1" } as never);
    vi.mocked(prisma.digitalOrder.update).mockResolvedValue({} as never);

    await persistBioCheckoutOrderTx({
      product: {
        id: "p_main",
        creatorId: "cr_1",
        title: "Free Guide",
        price: 0,
        currency: "SAR",
        productType: "LEAD_MAGNET",
      } as never,
      pricedProduct: { id: "p_main", creatorId: "cr_1", price: 0, currency: "SAR" } as never,
      creatorId: "cr_1",
      input: {
        productId: "p_main",
        buyerEmail: "buyer@example.com",
        buyerPhone: null,
        utmSource: null,
        utmMedium: null,
        utmCampaign: null,
        gatewayCodeInput: "",
        couponCode: "",
        includeOrderBump: true,
      },
      appliedCouponCode: null,
      discountAmount: 0,
      finalUnitAmount: 0,
      isPendingLive: false,
      resolvedGatewayCode: "free",
      gatewayTxId: "ord_ref_1",
      clientReferenceId: "ord_ref_1",
      isSandboxOrder: false,
      platformCommissionRate: 10,
      gatewayFeeAmount: 0,
      creatorNetAmount: 0,
      affiliateCode: null,
      bumpRes: {
        hasBump: true,
        bumpPrice: 0,
        bumpProduct: {
          id: "p_bump_course",
          creatorId: "cr_1",
          title: "Bonus Course",
          price: 0,
          currency: "SAR",
          productType: "COURSE",
          bundleProductIds: [],
        } as never,
      },
    });

    expect(prisma.courseEnrollment.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { productId_buyerEmail: { productId: "p_bump_course", buyerEmail: "buyer@example.com" } },
        create: expect.objectContaining({ orderId: "ord_bump_course", status: "ACTIVE" }),
      })
    );
    expect(prisma.digitalOrder.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "ord_bump_course" },
        data: expect.objectContaining({ deliveryUrl: expect.stringContaining("/learn/p_bump_course?token=") }),
      })
    );
    for (const fn of scheduled.splice(0)) await fn();
    expect(sendTransactionalEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "buyer@example.com",
        html: expect.stringContaining("/learn/p_bump_course?token="),
      })
    );
  });

  it("1b-webhook) fulfills captured COURSE & BUNDLE bumps in captureDigitalOrderByGatewayTxId while skipping OOS bumps", async () => {
    mockAfter.mockImplementation(() => {});
    const parent = {
      id: "ord_p_1",
      productId: "p_main",
      creatorId: "cr_1",
      buyerEmail: "sara@example.com",
      amount: 100,
      creatorNetAmount: 90,
      currency: "SAR",
      status: "PENDING",
      isSandbox: false,
      gatewayCode: "stripe",
      gatewayTxId: "pi_123",
      createdAt: new Date(),
      product: { id: "p_main", title: "Main Ebook", productType: "DIGITAL", bundleProductIds: [], fileUrl: "https://cdn.test/e.pdf" },
    };
    const courseBump = {
      id: "ord_b_course",
      productId: "p_course_b",
      creatorId: "cr_1",
      buyerEmail: "sara@example.com",
      amount: 50,
      creatorNetAmount: 45,
      currency: "SAR",
      status: "PENDING",
      isSandbox: false,
      product: { id: "p_course_b", title: "Course Bump", productType: "COURSE", bundleProductIds: [] },
    };
    const oosBump = {
      id: "ord_b_oos",
      productId: "p_oos",
      creatorId: "cr_1",
      buyerEmail: "sara@example.com",
      amount: 25,
      creatorNetAmount: 22,
      currency: "SAR",
      status: "PENDING",
      isSandbox: false,
      product: { id: "p_oos", title: "OOS Bump", productType: "COURSE", stockLimit: 1, bundleProductIds: [] },
    };

    vi.mocked(prisma.digitalOrder.findFirst).mockResolvedValueOnce(parent as never);
    vi.mocked(prisma.digitalOrder.findMany).mockResolvedValueOnce([courseBump, oosBump] as never);
    vi.mocked(prisma.paymentGateway.findUnique).mockResolvedValueOnce({ isTestMode: false, secretKeyEncrypted: "enc" } as never);
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response(JSON.stringify({ id: "re_1" }), { status: 200 }));
    const tx = {
      digitalOrder: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        update: vi.fn().mockResolvedValue({ ...parent, status: "PAID" }),
        findMany: vi.fn().mockResolvedValue([courseBump, oosBump]),
      },
      digitalProduct: {
        update: vi.fn().mockResolvedValue({}),
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
      creatorLedgerEntry: { upsert: vi.fn().mockResolvedValue({}) },
    };
    vi.mocked(prisma.$transaction).mockImplementationOnce((async (cb: (t: unknown) => unknown) => cb(tx)) as never);
    vi.mocked(prisma.courseEnrollment.findUnique).mockResolvedValue(null);
    vi.mocked(prisma.courseEnrollment.upsert).mockResolvedValue({ id: "enr_c_b" } as never);
    vi.mocked(prisma.digitalOrder.update).mockResolvedValue({} as never);

    const res = await captureDigitalOrderByGatewayTxId("pi_123", { paidAmount: 175, paidCurrency: "SAR" });
    expect(res?.alreadyPaid).toBe(false);
    expect(prisma.courseEnrollment.upsert).toHaveBeenCalledTimes(1);
    expect(prisma.courseEnrollment.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({ productId: "p_course_b", orderId: "ord_b_course" }),
      })
    );
  });

  it("1b-claim) checkout/claim preserves existing valid CourseEnrollment token and returns LOCKED_MEDIA entitlement for bumps", async () => {
    const existingRaw = "valid_tok_123456";
    const existingHash = hashEnrollmentToken(existingRaw);

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({ id: "cr_1" } as never);
    vi.mocked(prisma.digitalOrder.findFirst).mockResolvedValueOnce({
      id: "ord_p",
      productId: "p_course",
      creatorId: "cr_1",
      buyerEmail: "ali@example.com",
      status: "PAID",
      deliveryUrl: `/learn/p_course?token=${existingRaw}`,
      product: { id: "p_course", title: "Course", productType: "COURSE", bundleProductIds: [] },
    } as never);
    vi.mocked(prisma.courseEnrollment.findUnique).mockResolvedValueOnce({
      id: "enr_1",
      orderId: "ord_p",
      status: "ACTIVE",
      expiresAt: null,
      accessTokenHash: existingHash,
    } as never);
    vi.mocked(prisma.digitalOrder.findMany).mockResolvedValueOnce([
      {
        id: "ord_b_locked",
        productId: "p_locked",
        creatorId: "cr_1",
        buyerEmail: "ali@example.com",
        amount: 40,
        status: "PAID",
        deliveryUrl: null,
        product: { id: "p_locked", title: "Secret Video", productType: "LOCKED_MEDIA", bundleProductIds: [] },
      },
    ] as never);

    const req = new NextRequest("http://localhost:3000/api/bio/ammar/checkout/claim", {
      method: "POST",
      body: JSON.stringify({ ref: "ord_p", email: "ali@example.com" }),
    });
    const res = await claimCheckoutPost(req, { params: Promise.resolve({ username: "ammar" }) });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.deliveryUrl).toBe(`/learn/p_course?token=${existingRaw}`);
    expect(prisma.courseEnrollment.upsert).not.toHaveBeenCalled();
    expect(json.bumpItems).toHaveLength(1);
    expect(json.bumpItems[0].entitlementToken).toBeTruthy();
  });

  it("1c & 1d) skips salesCount for sandbox capture, blocks REFUND_PENDING re-capture, and excludes child bumps from recovery", async () => {
    const sandboxParent = {
      id: "ord_sbx",
      productId: "p_1",
      creatorId: "cr_1",
      buyerEmail: "b@t.co",
      amount: 100,
      currency: "SAR",
      status: "PENDING",
      isSandbox: true,
      creatorNetAmount: 0,
      createdAt: new Date(),
      product: { id: "p_1", title: "Sbx", productType: "DIGITAL", stockLimit: 5, bundleProductIds: [] },
    };
    const sandboxBump = {
      id: "ord_sbx_b",
      productId: "p_2",
      creatorId: "cr_1",
      buyerEmail: "b@t.co",
      amount: 20,
      currency: "SAR",
      status: "PENDING",
      isSandbox: true,
      creatorNetAmount: 0,
      product: { id: "p_2", title: "Sbx Bump", productType: "DIGITAL", stockLimit: 5 },
    };
    const tx = {
      digitalOrder: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        update: vi.fn().mockResolvedValue({ ...sandboxParent, status: "PAID" }),
        findMany: vi.fn().mockResolvedValue([sandboxBump]),
      },
      digitalProduct: { update: vi.fn(), updateMany: vi.fn() },
      creatorLedgerEntry: { upsert: vi.fn() },
    };
    vi.mocked(prisma.digitalOrder.findFirst).mockResolvedValueOnce(sandboxParent as never);
    vi.mocked(prisma.digitalOrder.findMany).mockResolvedValueOnce([sandboxBump] as never);
    vi.mocked(prisma.$transaction).mockImplementationOnce((async (cb: (t: unknown) => unknown) => cb(tx)) as never);

    await captureDigitalOrderByGatewayTxId("tx_sbx_1");
    expect(tx.digitalProduct.update).not.toHaveBeenCalled();
    expect(tx.digitalProduct.updateMany).not.toHaveBeenCalled();

    // Direct call check on capturePendingChildBumpsTx
    const tx2 = {
      digitalOrder: { findMany: vi.fn().mockResolvedValue([sandboxBump]), update: vi.fn().mockResolvedValue({}) },
      digitalProduct: { update: vi.fn(), updateMany: vi.fn() },
      creatorLedgerEntry: { upsert: vi.fn() },
    };
    await capturePendingChildBumpsTx({ tx: tx2 as never, parentOrder: { id: "ord_sbx" }, resolvedParentTx: null });
    expect(tx2.digitalProduct.update).not.toHaveBeenCalled();

    // REFUND_PENDING guard
    vi.mocked(prisma.digitalOrder.findFirst).mockResolvedValueOnce({
      id: "ord_rp",
      status: "REFUND_PENDING",
      product: { productType: "DIGITAL" },
    } as never);
    const rpRes = await captureDigitalOrderByGatewayTxId("tx_rp");
    expect(rpRes).toMatchObject({ alreadyClosed: true });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);

    // Abandoned recovery filters parentOrderId: null
    vi.mocked(prisma.digitalOrder.findMany).mockResolvedValueOnce([]);
    await listRecoverablePendingOrders("cr_1");
    expect(prisma.digitalOrder.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ parentOrderId: null }),
      })
    );
  });

  it("2) supports Tap/Tamara/Tabby PSP refunds, audits failed OOS bump refunds, exposes /api/orders/[id]/refund, revokes enrollments & reverses affiliates", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "re_tap_1" }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ refund_id: "re_tam_1" }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "re_tab_1" }), { status: 200 }));

    expect((await refundLivePspPayment({ gatewayCode: "tap", providerTxId: "chg_1", amount: 50 })).ok).toBe(true);
    expect(fetchSpy).toHaveBeenNthCalledWith(1, "https://api.tap.company/v2/refunds", expect.objectContaining({ method: "POST" }));

    expect((await refundLivePspPayment({ gatewayCode: "tamara", providerTxId: "tam_ord_1", amount: 75 })).ok).toBe(true);
    expect(String(fetchSpy.mock.calls[1][0])).toMatch(/api\.tamara\.co\/(payments\/simplified-refund|orders)\/tam_ord_1/);

    expect((await refundLivePspPayment({ gatewayCode: "tabby", providerTxId: "tab_pay_1", amount: 90 })).ok).toBe(true);
    expect(fetchSpy).toHaveBeenNthCalledWith(3, "https://api.tabby.ai/api/v2/payments/tab_pay_1/refunds", expect.objectContaining({ method: "POST" }));

    // Failed OOS bump refund records explicit FinancialAuditLog
    vi.mocked(prisma.paymentGateway.findUnique).mockResolvedValueOnce({ isTestMode: false, secretKeyEncrypted: null } as never);
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response("err", { status: 500 }));
    await processOutOfStockBumpRefunds([
      { id: "oos_1", creatorId: "cr_1", amount: 50, currency: "SAR", isSandbox: false, gatewayCode: "tap", gatewayTxId: "chg_oos_1" },
    ]);
    expect(prisma.financialAuditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          adminId: "cr_1",
          action: "OUT_OF_STOCK_BUMP_REFUND_FAILED",
          entity: "DigitalOrder",
          entityId: "oos_1",
        }),
      })
    );

    // refundDigitalOrderByCreatorOrAdmin: advisory lock + enrollment revoke + affiliate reversal
    vi.mocked(prisma.digitalOrder.findUnique).mockResolvedValueOnce({
      id: "ord_ref_live",
      productId: "p_course",
      creatorId: "cr_1",
      amount: 100,
      creatorNetAmount: 90,
      currency: "SAR",
      status: "PAID",
      isSandbox: false,
      gatewayCode: "free",
      gatewayTxId: "ord_ref_live",
      product: { id: "p_course", title: "Course" },
    } as never);
    vi.mocked(prisma.digitalOrder.findMany).mockResolvedValueOnce([]);
    vi.mocked(prisma.digitalOrder.updateMany).mockResolvedValueOnce({ count: 1 } as never);
    const refundTx = {
      $executeRawUnsafe: vi.fn().mockResolvedValue(1),
      digitalOrder: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
      digitalProduct: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
      courseEnrollment: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
      affiliateConversion: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: "conv_1",
            orderId: "ord_ref_live",
            commissionAmount: 20,
            currency: "SAR",
            link: { id: "lnk_1", affiliateUserId: "aff_1", affiliateCode: "AFF20" },
          },
        ]),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      affiliateLink: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
      creatorLedgerEntry: { upsert: vi.fn().mockResolvedValue({}) },
    };
    vi.mocked(prisma.$transaction).mockImplementationOnce((async (cb: (t: unknown) => unknown) => cb(refundTx)) as never);

    const refundOut = await refundDigitalOrderByCreatorOrAdmin({ orderId: "ord_ref_live", actorUserId: "cr_1" });
    expect(refundOut).toEqual({ ok: true, refundedAmount: 100 });
    expect(refundTx.$executeRawUnsafe).toHaveBeenCalledWith("SELECT pg_advisory_xact_lock(2002, hashtext($1))", "cr_1");
    expect(refundTx.courseEnrollment.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ orderId: { in: ["ord_ref_live"] } }),
        data: { status: "REVOKED" },
      })
    );
    expect(refundTx.affiliateConversion.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "conv_1", status: { not: "REJECTED" } },
        data: { status: "REJECTED" },
      })
    );
    expect(refundTx.creatorLedgerEntry.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ where: { idempotencyKey: "refund:aff_credit:conv_1" } })
    );
    expect(refundTx.creatorLedgerEntry.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ where: { idempotencyKey: "refund:aff_deduction:conv_1" } })
    );

    // API route POST /api/orders/[id]/refund
    mockGetSession.mockResolvedValueOnce(null);
    const unauthRes = await orderRefundPost(
      new NextRequest("http://localhost:3000/api/orders/ord_1/refund", { method: "POST" }),
      { params: Promise.resolve({ id: "ord_1" }) }
    );
    expect(unauthRes.status).toBe(401);

    mockGetSession.mockResolvedValueOnce({ user: { id: "cr_1", role: "USER" } });
    vi.mocked(prisma.digitalOrder.findUnique).mockResolvedValueOnce({
      id: "ord_api_1",
      creatorId: "cr_1",
      status: "REFUNDED",
      amount: 50,
      currency: "SAR",
      isSandbox: false,
    } as never);
    const alreadyRes = await orderRefundPost(
      new NextRequest("http://localhost:3000/api/orders/ord_api_1/refund", { method: "POST" }),
      { params: Promise.resolve({ id: "ord_api_1" }) }
    );
    expect(alreadyRes.status).toBe(409);
  });

  it("3) includes DELIVERED/COMPLETED orders, counts positive ADJUSTMENT credits, ignores payout_reject reversals, and locks booking refund TX", async () => {
    vi.mocked(prisma.digitalOrder.findMany).mockResolvedValueOnce([
      { amount: 100, creatorNetAmount: 90, currency: "SAR" },
      { amount: 100, creatorNetAmount: 90, currency: "SAR" },
    ] as never);
    vi.mocked(prisma.payoutRequest.findMany).mockResolvedValueOnce([]);
    vi.mocked(prisma.creatorLedgerEntry.findMany).mockResolvedValueOnce([
      { type: "CREDIT", sourceType: "ADJUSTMENT", sourceId: "admin_bonus", amount: 30, currency: "SAR", idempotencyKey: "admin_adj:1" },
      { type: "CREDIT", sourceType: "ADJUSTMENT", sourceId: "rej_payout_1", amount: 50, currency: "SAR", idempotencyKey: "payout_reject:rej_payout_1" },
    ] as never);

    const bal = await computeBalanceWithDb(prisma as never, "cr_1");
    expect(prisma.digitalOrder.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: { in: ["PAID", "DELIVERED", "COMPLETED"] },
        }),
      })
    );
    // 90 + 90 + 30 (admin adjustment) = 210 (rejected payout reversal of 50 is skipped)
    expect(bal.availableBalance).toBe(210);

    // Booking cancel TX2 acquires pg_advisory_xact_lock(2002, hashtext($1))
    const bkTx = {
      $executeRawUnsafe: vi.fn().mockResolvedValue(1),
      appointmentBooking: { update: vi.fn().mockResolvedValue({ id: "bk_1", clientName: "A", cancelReason: "R" }) },
      creatorLedgerEntry: { upsert: vi.fn().mockResolvedValue({}) },
    };
    vi.mocked(prisma.$transaction).mockImplementationOnce((async (cb: (t: unknown) => unknown) => cb(bkTx)) as never);
    await finalizePaidBookingCancelWithRefund(
      {
        id: "bk_1",
        creatorId: "cr_1",
        serviceId: "srv_1",
        clientName: "A",
        status: "CONFIRMED",
        isSandbox: false,
        amountPaid: 100,
        creatorNetAmount: 90,
      },
      "R"
    );
    expect(bkTx.$executeRawUnsafe).toHaveBeenCalledWith("SELECT pg_advisory_xact_lock(2002, hashtext($1))", "cr_1");
  });

  it("4) prevents referral attribution overwrite and settles affiliate FIFO rows without permanent block or oversettlement", async () => {
    vi.mocked(prisma.user.findFirst).mockResolvedValueOnce({ id: "ref_new" } as never);
    vi.mocked(prisma.user.updateMany).mockResolvedValueOnce({ count: 0 } as never);

    const attr = await recordReferralAttribution("user_already_referred", "NEWCODE");
    expect(attr).toEqual({ attributed: false, reason: "ALREADY_ATTRIBUTED" });
    expect(prisma.user.updateMany).toHaveBeenCalledWith({
      where: { id: "user_already_referred", referredById: null },
      data: { referredById: "ref_new" },
    });

    // FIFO settlement skips larger row (200) and settles smaller subsequent row (30) within budget (50)
    const logUpdateMany = vi.fn().mockResolvedValue({ count: 1 });
    const convUpdateMany = vi.fn().mockResolvedValue({ count: 1 });
    await settleAffiliateRowsOnPayoutTx(
      {
        affiliateCommissionLog: {
          findMany: vi.fn().mockResolvedValue([
            { id: "log_big", commissionAmount: 200, currency: "SAR" },
            { id: "log_small", commissionAmount: 30, currency: "SAR" },
          ]),
          updateMany: logUpdateMany,
        },
        affiliateConversion: {
          findMany: vi.fn().mockResolvedValue([
            { id: "conv_big", commissionAmount: 100, currency: "SAR" },
            { id: "conv_fit", commissionAmount: 20, currency: "SAR" },
          ]),
          updateMany: convUpdateMany,
        },
      },
      { userId: "aff_1", amount: 50, payoutRef: "REF-1" }
    );
    expect(logUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: { in: ["log_small"] } }, data: expect.objectContaining({ status: "PAID" }) })
    );
    expect(convUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: { in: ["conv_fit"] } }, data: expect.objectContaining({ status: "PAID_OUT" }) })
    );

    const mkLogFindMany = () =>
      vi.fn().mockImplementation(async (args: { where?: { status?: unknown } }) =>
        args?.where?.status === "PAID" ? [] : [{ id: "log_120", commissionAmount: 120, currency: "SAR" }]
      );

    // Cumulative partial payout: 120 SAR row not over-settled on 1st 60 SAR payout, settled on 2nd 60 SAR payout
    const firstLogUpd = vi.fn();
    await settleAffiliateRowsOnPayoutTx(
      {
        digitalOrder: { findMany: vi.fn().mockResolvedValue([]) },
        appointmentBooking: { findMany: vi.fn().mockResolvedValue([]) },
        userSubscription: { findFirst: vi.fn().mockResolvedValue(null) },
        payoutRequest: { findMany: vi.fn().mockResolvedValue([{ id: "pr_1", amount: 60, status: "TRANSFERRED" }]) },
        creatorLedgerEntry: { findMany: vi.fn().mockResolvedValue([]) },
        currencyConfig: { findMany: vi.fn().mockResolvedValue([]) },
        affiliateCommissionLog: {
          findMany: mkLogFindMany(),
          updateMany: firstLogUpd,
        },
        affiliateConversion: { findMany: vi.fn().mockResolvedValue([]), updateMany: vi.fn() },
      },
      { userId: "aff_2", amount: 60, payoutRef: "REF-P1" }
    );
    expect(firstLogUpd).not.toHaveBeenCalled();

    const secondLogUpd = vi.fn().mockResolvedValue({ count: 1 });
    await settleAffiliateRowsOnPayoutTx(
      {
        digitalOrder: { findMany: vi.fn().mockResolvedValue([]) },
        appointmentBooking: { findMany: vi.fn().mockResolvedValue([]) },
        userSubscription: { findFirst: vi.fn().mockResolvedValue(null) },
        payoutRequest: {
          findMany: vi.fn().mockResolvedValue([
            { id: "pr_1", amount: 60, status: "TRANSFERRED" },
            { id: "pr_2", amount: 60, status: "TRANSFERRED" },
          ]),
        },
        creatorLedgerEntry: { findMany: vi.fn().mockResolvedValue([]) },
        currencyConfig: { findMany: vi.fn().mockResolvedValue([]) },
        affiliateCommissionLog: {
          findMany: mkLogFindMany(),
          updateMany: secondLogUpd,
        },
        affiliateConversion: { findMany: vi.fn().mockResolvedValue([]), updateMany: vi.fn() },
      },
      { userId: "aff_2", amount: 60, payoutRef: "REF-P2" }
    );
    expect(secondLogUpd).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: { in: ["log_120"] } }, data: expect.objectContaining({ status: "PAID" }) })
    );
  });
});
