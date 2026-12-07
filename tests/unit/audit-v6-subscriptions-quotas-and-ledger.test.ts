import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const {
  mockPrisma,
  mockGetServerSession,
  mockRequireAdminSession,
  mockRefundLivePspPayment,
  mockFetchGcalBusy,
} = vi.hoisted(() => ({
  mockPrisma: {
    financialInvoice: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    userSubscription: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      updateMany: vi.fn(),
      upsert: vi.fn(),
    },
    subscriptionPlan: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
    },
    paymentGateway: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
    },
    payoutRequest: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    digitalOrder: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    appointmentBooking: {
      findMany: vi.fn(),
    },
    consultationService: {
      findMany: vi.fn(),
    },
    creatorLedgerEntry: {
      findMany: vi.fn(),
      upsert: vi.fn(),
      create: vi.fn(),
      createMany: vi.fn(),
    },
    currencyConfig: {
      findMany: vi.fn(),
    },
    affiliateCommissionLog: {
      findMany: vi.fn(),
      aggregate: vi.fn(),
      updateMany: vi.fn(),
    },
    affiliateConversion: {
      findMany: vi.fn(),
      updateMany: vi.fn(),
    },
    nfcCardOrder: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    profile: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      upsert: vi.fn(),
    },
    user: {
      findUnique: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    link: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      update: vi.fn(),
    },
    socialLink: {
      count: vi.fn(),
      findMany: vi.fn(),
    },
    dailyProfileStat: {
      findMany: vi.fn(),
      aggregate: vi.fn(),
    },
    dailyLinkStat: {
      aggregate: vi.fn(),
    },
    digitalProduct: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    courseEnrollment: {
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    financialAuditLog: {
      create: vi.fn(),
    },
    $transaction: vi.fn(),
  },
  mockGetServerSession: vi.fn(),
  mockRequireAdminSession: vi.fn(),
  mockRefundLivePspPayment: vi.fn(),
  mockFetchGcalBusy: vi.fn(),
}));

vi.mock("@/shared/db", () => ({ prisma: mockPrisma }));
vi.mock("next-auth", () => ({ getServerSession: mockGetServerSession }));
vi.mock("@/features/auth/server/auth.options", () => ({ authOptions: {} }));
vi.mock("@/features/admin/server/admin.guard", () => ({ requireAdminSession: mockRequireAdminSession }));
vi.mock("@/shared/lib/request-security", () => ({ enforceSameOrigin: vi.fn(() => null) }));
vi.mock("@/shared/lib/rate-limiter", () => ({ enforceRateLimitAsync: vi.fn(async () => null) }));
vi.mock("@/features/payments/services/psp-refund.service", () => ({
  refundLivePspPayment: mockRefundLivePspPayment,
}));
vi.mock("@/features/payments/services/psp-webhooks.service", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/features/payments/services/psp-webhooks.service")>();
  return {
    ...actual,
    refundLivePspPayment: mockRefundLivePspPayment,
  };
});
vi.mock("@/features/appointments/server/google-calendar.service", () => ({
  fetchGoogleCalendarBusySlots: mockFetchGcalBusy,
}));
vi.mock("@/features/analytics/services/analytics-breakdown.service", () => ({
  aggregateAnalyticsBreakdowns: vi.fn().mockResolvedValue({
    trafficSources: [{ source: "instagram", clicks: 50 }],
    countries: [{ country: "SA", clicks: 50 }],
    devices: [{ device: "mobile", clicks: 50 }],
    utmClicks: [{ campaign: "spring", clicks: 10 }],
  }),
}));
vi.mock("@/features/analytics/services/revenue-analytics.service", () => ({
  getCreatorRevenueFunnel: vi.fn().mockResolvedValue({
    primaryCurrency: "SAR",
    grossRevenue: 100,
    netRevenue: 95,
    paidOrdersCount: 1,
    conversionRatePct: 2,
    viewsGrowthPct: 10,
    utmBreakdown: [],
  }),
}));

import { POST as subWebhookPost } from "@/app/api/subscriptions/webhooks/[gateway]/route";
import { processPaymentFailure } from "@/features/subscriptions/services/webhook-lifecycle.service";
import { PATCH as adminPayoutPatch } from "@/app/api/admin/payouts/route";
import { processAutomatedPayout } from "@/features/settings/server/payout-gateway.service";
import { getPublicProfileByDomain } from "@/features/bio/services/profile.service";
import { refundAdminInvoice } from "@/features/admin/server/financials/invoices.service";
import { handleRecurringSubscriptionWebhook } from "@/features/courses/server/recurring-webhook.service";
import { processBioAgentQuery } from "@/features/ai/server/ai-bio-agent.service";
import { GET as analyticsGet } from "@/app/api/analytics/route";
import { PATCH as profilePatch } from "@/app/api/profile/route";
import { PATCH as linkPatch } from "@/app/api/links/[id]/route";
import { updateNfcOrderStatusByAdmin } from "@/features/nfc-card/server/nfc-fulfillment.service";
import { POST as productsPost } from "@/app/api/products/route";
import { refundDigitalOrderByCreatorOrAdmin } from "@/features/orders/server/order-refund.service";
import { settleEscrowCommissions } from "@/features/affiliate/server/affiliate.service";
import { resolveRegionalPppDiscount } from "@/features/scarcity/server/geo-pricing.service";
import { assertNoGoogleCalendarConflict } from "@/features/appointments/server/calendar-busy.helper";
import { getCreatorBookingsOverview } from "@/features/appointments/server/bookings.service";

describe("Audit v6 Task 2 (P1+P2): Subscriptions, Quotas, Ledger & Product Safety", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.$transaction.mockImplementation(async (cbOrOps: unknown) => {
      if (typeof cbOrOps === "function") return cbOrOps(mockPrisma);
      return Promise.all(cbOrOps as Promise<unknown>[]);
    });
    mockPrisma.paymentGateway.findUnique.mockResolvedValue({ code: "stripe", isTestMode: false });
    mockPrisma.currencyConfig.findMany.mockResolvedValue([
      { code: "SAR", exchangeRateToUSD: 3.75 },
      { code: "USD", exchangeRateToUSD: 1.0 },
    ]);
    mockRequireAdminSession.mockResolvedValue({
      authorized: true,
      user: { id: "admin_1", role: "ADMIN" },
    });
  });

  it("P1-1: processes subscription cancellation on an already-PAID invoice and keeps unexpired ACTIVE sub out of PAST_DUE on failed renewal", async () => {
    const paidInv = {
      id: "inv_paid_1",
      userId: "u_sub_1",
      status: "PAID",
      gatewayCode: "stripe",
      planId: "plan_pro",
      billingCycle: "MONTHLY",
      amountTotal: 49,
      amountSubtotal: 49,
      discountAmount: 0,
      currency: "SAR",
      gatewayTxId: "in_123",
      clientReferenceId: "ref_123",
    };
    mockPrisma.financialInvoice.findFirst.mockResolvedValue(paidInv);
    mockPrisma.userSubscription.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.user.findUnique.mockResolvedValue({ role: "PRO" });

    const req = new NextRequest("http://localhost/api/subscriptions/webhooks/stripe", {
      method: "POST",
      body: JSON.stringify({
        type: "customer.subscription.deleted",
        data: { object: { id: "in_123", subscription: "sub_live_1" } },
      }),
    });
    const res = await subWebhookPost(req, { params: Promise.resolve({ gateway: "stripe" }) });
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.event).toBe("subscription.canceled");
    expect(mockPrisma.userSubscription.updateMany).toHaveBeenCalled();

    // Unexpired active sub must NOT be overwritten to PAST_DUE
    mockPrisma.financialInvoice.updateMany.mockResolvedValue({ count: 1 });
    await processPaymentFailure("inv_fail_2", "u_sub_1", { gatewayCode: "stripe", billingCycle: "MONTHLY" });
    expect(mockPrisma.userSubscription.updateMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          currentPeriodEnd: { lte: expect.any(Date) },
        }),
      })
    );
  });

  it("P1-2 & P2-3: re-checks live balance before admin payout APPROVE/TRANSFERRED and scopes Saudi IBAN strictly to SARIE_INSTANT", async () => {
    mockPrisma.payoutRequest.findUnique.mockResolvedValueOnce({
      id: "pay_over",
      userId: "u_creator_1",
      amount: 100,
      currency: "SAR",
      status: "PENDING",
      user: { payoutProfile: { bankName: "SNB", iban: "SA0380000000608010167519", beneficiaryName: "Ali" } },
    });
    // Creator had order 100 refunded -> raw net available excluding pay_over is 0 < 100
    mockPrisma.profile.findUnique.mockResolvedValueOnce({ plan: "PRO" });
    mockPrisma.userSubscription.findUnique.mockResolvedValueOnce(null);
    mockPrisma.subscriptionPlan.findFirst.mockResolvedValueOnce(null);
    mockPrisma.digitalOrder.findMany.mockResolvedValueOnce([]);
    mockPrisma.appointmentBooking.findMany.mockResolvedValueOnce([]);
    mockPrisma.payoutRequest.findMany.mockResolvedValueOnce([
      { id: "pay_over", status: "PENDING", amount: 100 },
    ]);
    mockPrisma.affiliateCommissionLog.findMany.mockResolvedValueOnce([]);
    mockPrisma.creatorLedgerEntry.findMany.mockResolvedValueOnce([]);

    const res = await adminPayoutPatch(
      new NextRequest("http://localhost/api/admin/payouts", {
        method: "PATCH",
        body: JSON.stringify({ payoutId: "pay_over", action: "APPROVE" }),
      })
    );
    expect(res.status).toBe(409);

    // GCC UAE IBAN should pass manual/non-SARIE rail and fail cleanly only for SARIE_INSTANT
    const gccManual = await processAutomatedPayout(
      { id: "p1", userId: "u1", amount: 100, currency: "SAR", payoutRail: "MANUAL" },
      { iban: "AE070331234567890123456" }
    );
    expect(gccManual.success).toBe(true);
    const gccSarie = await processAutomatedPayout(
      { id: "p2", userId: "u1", amount: 100, currency: "SAR", payoutRail: "SARIE_INSTANT" },
      { iban: "AE070331234567890123456" }
    );
    expect(gccSarie.success).toBe(false);
  });

  it("P1-3: blocks custom domain resolution when allowCustomDomain subscription is missing or expired", async () => {
    mockPrisma.profile.findFirst.mockResolvedValueOnce({
      user: { id: "u_dom_1", username: "expdomain", role: "USER" },
    });
    mockPrisma.userSubscription.findUnique.mockResolvedValueOnce({
      status: "EXPIRED",
      billingCycle: "MONTHLY",
      currentPeriodEnd: new Date(Date.now() - 10_000),
      plan: { quotas: { allowCustomDomain: true } },
    });
    mockPrisma.subscriptionPlan.findFirst.mockResolvedValueOnce({
      quotas: { allowCustomDomain: false },
    });
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: "u_dom_1",
      username: "expdomain",
      isSuspended: false,
      isDeleted: false,
      profile: { displayName: "Exp", isPublished: true },
      links: [],
      socials: [],
    });

    const profile = await getPublicProfileByDomain("custom.example.com");
    expect(profile).toBeNull();
    expect(mockPrisma.user.findUnique).not.toHaveBeenCalled();
  });

  it("P1-4: enforces atomic REFUND_PENDING claim, preserves PRO if another active plan exists, and syncs NFC order on refundAdminInvoice", async () => {
    mockPrisma.financialInvoice.findUnique.mockResolvedValueOnce({
      id: "inv_nfc_1",
      invoiceNumber: "INV-NFC-1",
      userId: "u_nfc",
      planId: "plan_pro",
      amountTotal: 149,
      currency: "SAR",
      gatewayCode: "stripe",
      gatewayTxId: "pi_live_99",
      clientReferenceId: "nfc_ref_99",
      status: "PAID",
    });
    mockPrisma.financialInvoice.updateMany.mockResolvedValueOnce({ count: 1 });
    mockRefundLivePspPayment.mockResolvedValueOnce({ ok: true });
    mockPrisma.financialInvoice.update.mockResolvedValueOnce({
      id: "inv_nfc_1",
      status: "REFUNDED",
      amountTotal: 149,
    });
    mockPrisma.affiliateCommissionLog.findMany.mockResolvedValueOnce([]);
    // Still has active lifetime sub
    mockPrisma.userSubscription.findMany.mockResolvedValueOnce([
      { status: "ACTIVE", billingCycle: "LIFETIME", currentPeriodEnd: null },
    ]);

    const res = await refundAdminInvoice("inv_nfc_1", "duplicate", "admin_1");
    expect(res.success).toBe(true);
    expect(mockPrisma.financialInvoice.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "inv_nfc_1", status: "PAID" },
        data: { status: "REFUND_PENDING" },
      })
    );
    expect(mockPrisma.user.updateMany).not.toHaveBeenCalled();
    expect(mockPrisma.nfcCardOrder.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: expect.any(Array),
        }),
        data: { status: "REFUNDED" },
      })
    );
  });

  it("P1-5: creates PAID DigitalOrder and CREDIT CreatorLedgerEntry on recurring course renewal", async () => {
    mockPrisma.courseEnrollment.findFirst.mockResolvedValueOnce({
      id: "enr_1",
      productId: "prod_course_1",
      creatorId: "creator_1",
      buyerEmail: "student@example.com",
      status: "ACTIVE",
    });
    mockPrisma.digitalProduct.findUnique.mockResolvedValueOnce({
      id: "prod_course_1",
      creatorId: "creator_1",
      title: "Pro Membership",
      price: 99,
      currency: "SAR",
    });
    mockPrisma.digitalOrder.findFirst.mockResolvedValueOnce(null);
    mockPrisma.courseEnrollment.update.mockResolvedValueOnce({ id: "enr_1" });
    mockPrisma.digitalOrder.create.mockResolvedValueOnce({
      id: "ord_rec_1",
      amount: 99,
      currency: "SAR",
      creatorNetAmount: 94.05,
    });
    mockPrisma.userSubscription.findUnique.mockResolvedValueOnce({
      status: "ACTIVE",
      billingCycle: "MONTHLY",
      currentPeriodEnd: new Date(Date.now() + 86400_000),
      plan: { quotas: { storeCommissionRate: 5 } },
    });

    const out = await handleRecurringSubscriptionWebhook(
      {
        type: "invoice.paid",
        subscriptionId: "sub_course_1",
        amount: 99,
        currency: "SAR",
        nextBillingDate: new Date("2027-01-07T00:00:00Z"),
      },
      mockPrisma as never
    );
    expect(out.success).toBe(true);
    expect(mockPrisma.digitalOrder.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          productId: "prod_course_1",
          status: "PAID",
          amount: 99,
        }),
      })
    );
    expect(mockPrisma.creatorLedgerEntry.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          type: "CREDIT",
          userId: "creator_1",
          amount: expect.any(Number),
        }),
      })
    );
  });

  it("P1-6 & P2-1: enforces allowAiCopilot, allowDetailedAnalytics, allowAdvancedThemes, and maxLinks on unarchive", async () => {
    // 1. AI Bio Agent blocked on free plan
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: "u_free_ai",
      username: "freeai",
      role: "USER",
      isSuspended: false,
      isDeleted: false,
      profile: { displayName: "Free", bio: "", isPublished: true },
      consultations: [],
      links: [],
    });
    mockPrisma.userSubscription.findUnique.mockResolvedValueOnce(null);
    mockPrisma.subscriptionPlan.findFirst.mockResolvedValueOnce({
      quotas: { allowAiCopilot: false },
    });
    const aiOut = await processBioAgentQuery({ username: "freeai", message: "hello" });
    expect((aiOut as { blocked?: boolean }).blocked).toBe(true);
    expect(mockPrisma.digitalProduct.findMany).not.toHaveBeenCalled();

    // 2. Analytics API strips detailed breakdowns on Free
    mockGetServerSession.mockResolvedValueOnce({ user: { id: "u_free_an" } });
    mockPrisma.user.findUnique.mockResolvedValueOnce({ username: "freean", role: "USER" });
    mockPrisma.userSubscription.findUnique.mockResolvedValueOnce(null);
    mockPrisma.subscriptionPlan.findFirst.mockResolvedValueOnce({
      quotas: { allowDetailedAnalytics: false },
    });
    mockPrisma.dailyProfileStat.findMany.mockResolvedValueOnce([]);
    mockPrisma.link.findMany.mockResolvedValueOnce([]);
    mockPrisma.dailyLinkStat.aggregate.mockResolvedValueOnce({ _sum: { clicks: 0 } });
    const anRes = await analyticsGet(new NextRequest("http://localhost/api/analytics?range=7"));
    const anBody = await anRes.json();
    expect(anRes.status).toBe(200);
    expect(anBody.analytics.trafficSources).toEqual([]);
    expect(anBody.analytics.analyticsLimited).toBe(true);

    // 3. Profile PATCH blocks customBackground on Free plan with 403
    mockGetServerSession.mockResolvedValueOnce({ user: { id: "u_free_prof", role: "USER" } });
    mockPrisma.userSubscription.findUnique.mockResolvedValueOnce(null);
    mockPrisma.subscriptionPlan.findFirst.mockResolvedValueOnce({
      quotas: { allowAdvancedThemes: false, customCssAllowed: false },
    });
    const profRes = await profilePatch(
      new NextRequest("http://localhost/api/profile", {
        method: "PATCH",
        body: JSON.stringify({ customBackground: "linear-gradient(135deg, #10b981 0%, #064e3b 100%)" }),
      })
    );
    expect(profRes.status).toBe(403);

    // 4. Link PATCH blocks unarchiving when maxLinks reached
    mockGetServerSession.mockResolvedValueOnce({ user: { id: "u_free_lnk", role: "USER" } });
    mockPrisma.link.findFirst.mockResolvedValueOnce({
      id: "lnk_arch_1",
      userId: "u_free_lnk",
      type: "LINK",
      isArchived: true,
      scheduledStart: null,
      scheduledEnd: null,
    });
    mockPrisma.userSubscription.findUnique.mockResolvedValueOnce(null);
    mockPrisma.subscriptionPlan.findFirst.mockResolvedValueOnce({ quotas: { maxLinks: 5 } });
    mockPrisma.link.count.mockResolvedValueOnce(5);
    mockPrisma.socialLink.count.mockResolvedValueOnce(1);
    const unarchRes = await linkPatch(
      new NextRequest("http://localhost/api/links/lnk_arch_1", {
        method: "PATCH",
        body: JSON.stringify({ isArchived: false }),
      }),
      { params: Promise.resolve({ id: "lnk_arch_1" }) }
    );
    expect(unarchRes.status).toBe(403);
  });

  it("P2-2, P2-4, P2-5: enforces NFC paid cancel block, bump currency parity, orphan bump refund block, PPP small floor, midnight GCal busy & booking currency normalization", async () => {
    // NFC paid -> CANCELLED blocked
    mockPrisma.nfcCardOrder.findUnique.mockResolvedValueOnce({
      id: "nfc_paid_1",
      status: "PAID_PENDING_PRINT",
      trackingNumber: null,
    });
    await expect(
      updateNfcOrderStatusByAdmin("nfc_paid_1", { status: "CANCELLED" })
    ).rejects.toThrow();

    // POST /api/products rejects bump currency mismatch
    mockGetServerSession.mockResolvedValueOnce({ user: { id: "u_prod_1" } });
    mockPrisma.digitalProduct.findMany.mockResolvedValueOnce([
      { id: "bump_usd", currency: "USD" },
    ]);
    const prodRes = await productsPost(
      new NextRequest("http://localhost/api/products", {
        method: "POST",
        body: JSON.stringify({
          title: "Main SAR",
          price: 50,
          currency: "SAR",
          productType: "DIGITAL",
          isOrderBumpActive: true,
          orderBumpProductId: "bump_usd",
        }),
      })
    );
    expect(prodRes.status).toBe(403);

    // Direct refund of child order bump blocked
    mockPrisma.digitalOrder.findUnique.mockResolvedValueOnce({
      id: "ord_child_1",
      parentOrderId: "ord_parent_1",
      creatorId: "u_prod_1",
      status: "PAID",
    });
    const childRefund = await refundDigitalOrderByCreatorOrAdmin({
      orderId: "ord_child_1",
      actorUserId: "u_prod_1",
    });
    expect(childRefund.ok).toBe(false);
    expect(childRefund.error).toBe("MUST_REFUND_PARENT_ORDER");

    // PPP floor should allow < 1 instead of clamping 0.5 * 0.7 up to 1
    const pppSmall = resolveRegionalPppDiscount("EG", 0.5, true);
    expect(pppSmall.finalAmount).toBe(0.35);

    // Google calendar busy check across midnight fetches both days
    mockFetchGcalBusy.mockResolvedValueOnce([]).mockResolvedValueOnce([
      { start: "2026-12-10T21:15:00.000Z", end: "2026-12-10T22:00:00.000Z" },
    ]);
    await expect(
      assertNoGoogleCalendarConflict({
        creatorId: "c1",
        startTime: new Date("2026-12-10T20:30:00.000Z"), // 23:30 Asia/Riyadh
        endTime: new Date("2026-12-10T21:30:00.000Z"),   // 00:30 next day Asia/Riyadh
        creatorTimezone: "Asia/Riyadh",
      })
    ).rejects.toThrow("SLOT_BUSY_CALENDAR");
    expect(mockFetchGcalBusy).toHaveBeenCalledTimes(2);

    // Booking overview normalizes mixed currency into defaultCurrency (e.g. USD 10 + SAR 50)
    mockPrisma.appointmentBooking.findMany.mockResolvedValueOnce([
      {
        id: "b1",
        status: "CONFIRMED",
        isSandbox: false,
        startTime: new Date(Date.now() + 86400_000),
        amountPaid: 10,
        creatorNetAmount: 9,
        service: { price: 10, currency: "USD" },
      },
      {
        id: "b2",
        status: "CONFIRMED",
        isSandbox: false,
        startTime: new Date(Date.now() + 86400_000),
        amountPaid: 50,
        creatorNetAmount: 45,
        service: { price: 50, currency: "SAR" },
      },
    ]);
    mockPrisma.consultationService.findMany.mockResolvedValueOnce([{ currency: "SAR" }]);
    const overview = await getCreatorBookingsOverview("c_mix");
    expect(overview.stats.currency).toBe("SAR");
    expect(overview.stats.totalRevenue).toBe(87.5); // 50 SAR + 10 USD * 3.75
    expect(overview.stats.netRevenue).toBe(78.75); // 45 SAR + 9 USD * 3.75

    // settleEscrowCommissions settles inside transaction
    mockPrisma.affiliateCommissionLog.findMany.mockResolvedValueOnce([
      { id: "cl_1", referrerId: "ref_1", planSlug: "pro", commissionAmount: 10, currency: "SAR" },
    ]);
    mockPrisma.affiliateCommissionLog.updateMany.mockResolvedValueOnce({ count: 1 });
    mockPrisma.creatorLedgerEntry.createMany.mockResolvedValueOnce({ count: 1 });
    const settled = await settleEscrowCommissions();
    expect(settled).toBe(1);
    expect(mockPrisma.$transaction).toHaveBeenCalled();
  });
});
