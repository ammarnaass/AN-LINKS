import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  getServerSession: vi.fn(),
  requireAdminSession: vi.fn(),
  sendTransactionalEmail: vi.fn(),
  processPendingDripSequences: vi.fn().mockResolvedValue({ stepsEvaluated: 0, sentCount: 0, timedOut: false }),
  processAllCreatorsAbandonedRecovery: vi.fn().mockResolvedValue({ creatorsProcessed: 0, totalRecovered: 0 }),
  processPendingOutboxBatch: vi.fn().mockResolvedValue({ dispatchedCount: 0, successCount: 0, failedCount: 0 }),
  settleEscrowCommissions: vi.fn().mockResolvedValue(0),
  expireStalePendingBookings: vi.fn().mockResolvedValue(0),
  prisma: {
    user: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      groupBy: vi.fn(),
    },
    userSubscription: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      groupBy: vi.fn(),
      count: vi.fn(),
      upsert: vi.fn(),
      updateMany: vi.fn(),
    },
    subscriptionPlan: { findUnique: vi.fn(), findFirst: vi.fn() },
    paymentGateway: { findUnique: vi.fn(), findFirst: vi.fn() },
    currencyConfig: { findUnique: vi.fn(), findMany: vi.fn() },
    promotionCoupon: { findUnique: vi.fn(), updateMany: vi.fn() },
    financialInvoice: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      count: vi.fn(),
      groupBy: vi.fn(),
    },
    financialAuditLog: { create: vi.fn() },
    creatorWebhookEndpoint: { findMany: vi.fn() },
    webhookOutbox: { create: vi.fn() },
    courseEnrollment: { findFirst: vi.fn(), findMany: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
    link: { count: vi.fn() },
    dailyLinkStat: { aggregate: vi.fn(), findMany: vi.fn() },
    dailyProfileStat: { aggregate: vi.fn(), groupBy: vi.fn() },
    digitalOrder: { groupBy: vi.fn() },
    linkClick: { groupBy: vi.fn() },
    creatorSubscriber: { count: vi.fn(), findMany: vi.fn(), updateMany: vi.fn() },
    newsletterBroadcast: { count: vi.fn(), findMany: vi.fn(), findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
    $transaction: vi.fn(),
  },
}));

vi.mock("next-auth", () => ({ getServerSession: mocks.getServerSession }));
vi.mock("@/features/admin/server/admin.guard", () => ({ requireAdminSession: mocks.requireAdminSession }));
vi.mock("@/shared/lib/mailer", () => ({ sendTransactionalEmail: mocks.sendTransactionalEmail }));
vi.mock("@/shared/lib/request-security", () => ({ enforceSameOrigin: vi.fn().mockReturnValue(null) }));
vi.mock("@/shared/lib/rate-limiter", () => ({ enforceRateLimitAsync: vi.fn().mockResolvedValue(null) }));
vi.mock("@/features/newsletter/server/email-drip.service", () => ({
  processPendingDripSequences: mocks.processPendingDripSequences,
  processAllCreatorsAbandonedRecovery: mocks.processAllCreatorsAbandonedRecovery,
}));
vi.mock("@/features/affiliate/server/affiliate.service", () => ({
  processSubscriptionCommission: vi.fn().mockResolvedValue(undefined),
  settleEscrowCommissions: mocks.settleEscrowCommissions,
}));
vi.mock("@/features/appointments/server/booking-lifecycle.service", () => ({
  expireStalePendingBookings: mocks.expireStalePendingBookings,
}));
vi.mock("@/shared/db", () => ({ prisma: mocks.prisma }));

import { resolveCreatorPlanCommissionRate } from "@/features/payments/services/settlement.service";
import { enqueueWebhookEvent } from "@/features/webhooks/services/webhook-outbox.service";
import { enqueueBookingWebhookTx } from "@/features/appointments/server/booking-notifications.service";
import { getCreatorAppointmentQuota } from "@/features/appointments/server/services.service";
import {
  processPaymentSuccess,
  processSubscriptionCancellation,
} from "@/features/subscriptions/services/webhook-lifecycle.service";
import { POST as subWebhookPost } from "@/app/api/subscriptions/webhooks/[gateway]/route";
import { POST as subCheckoutPost } from "@/app/api/subscriptions/checkout/route";
import { POST as validateCouponPost } from "@/app/api/subscriptions/validate-coupon/route";
import { handleRecurringSubscriptionWebhook } from "@/features/courses/server/recurring-webhook.service";
import { processMembershipLifecycle } from "@/features/courses/server/membership-renewal.service";
import * as marketingCronRoute from "@/app/api/cron/marketing-automations/route";
import * as dispatchCronRoute from "@/app/api/cron/dispatch-webhooks/route";
import { getPlatformAnalyticsData } from "@/features/admin/server/admin-analytics.service";
import { aggregateAnalyticsBreakdowns } from "@/features/analytics/services/analytics-breakdown.service";
import { POST as adminNewsletterPost } from "@/app/api/admin/newsletter/route";
import { GET as newsletterUnsubGet } from "@/app/api/newsletter/unsubscribe/route";
import { createUnsubscribeSignature } from "@/shared/lib/html-escape";

describe("Fix Wave C2: Subscriptions, Cron, Analytics & Newsletter Remediation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.CRON_SECRET = "c2_cron_secret";
    mocks.prisma.$transaction.mockImplementation(async (arg: unknown) => {
      if (typeof arg === "function") return (arg as (tx: typeof mocks.prisma) => Promise<unknown>)(mocks.prisma);
      if (Array.isArray(arg)) return Promise.all(arg);
      return arg;
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("1. active-subscription helper validates period/LIFETIME, expires stale subs, and protects ADMIN role", async () => {
    const helper = await import("@/features/subscriptions/server/active-subscription.helper");
    const now = new Date("2026-12-05T12:00:00Z");

    expect(helper.ACTIVE_SUBSCRIPTION_WHERE.status).toEqual({ in: ["ACTIVE", "TRIAL"] });
    expect(helper.hasValidSubscriptionPeriod({ status: "ACTIVE", billingCycle: "MONTHLY", currentPeriodEnd: new Date("2026-12-05T11:00:00Z") }, now)).toBe(false);
    expect(helper.hasValidSubscriptionPeriod({ status: "TRIAL", billingCycle: "MONTHLY", currentPeriodEnd: new Date("2026-12-06T00:00:00Z") }, now)).toBe(true);
    expect(helper.hasValidSubscriptionPeriod({ status: "ACTIVE", billingCycle: "LIFETIME", currentPeriodEnd: new Date("2026-01-01T00:00:00Z") }, now)).toBe(true);

    mocks.prisma.userSubscription.findMany
      .mockResolvedValueOnce([
        { id: "sub_exp", userId: "u_pro", cancelAtPeriodEnd: false },
        { id: "sub_can", userId: "u_admin", cancelAtPeriodEnd: true },
        { id: "sub_other", userId: "u_still_active", cancelAtPeriodEnd: false },
      ])
      .mockResolvedValueOnce([{ userId: "u_still_active", status: "ACTIVE", billingCycle: "LIFETIME", currentPeriodEnd: null }]);
    mocks.prisma.userSubscription.updateMany.mockResolvedValue({ count: 1 });
    mocks.prisma.user.updateMany.mockResolvedValue({ count: 1 });

    const res = await helper.expireStaleUserSubscriptions(now);
    expect(res.expiredCount).toBe(2);
    expect(res.canceledCount).toBe(1);
    expect(mocks.prisma.user.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["u_pro", "u_admin"] }, role: "PRO" },
      data: { role: "USER" },
    });
  });

  it("2. enforces active period condition across settlement, webhook-outbox, booking-notifications, and appointments services", async () => {
    mocks.prisma.userSubscription.findFirst.mockResolvedValue(null);
    mocks.prisma.creatorWebhookEndpoint.findMany.mockResolvedValue([]);
    mocks.prisma.user.findUnique.mockResolvedValue({ role: "USER" });

    await resolveCreatorPlanCommissionRate(mocks.prisma as any, "c1");
    await enqueueWebhookEvent({ creatorId: "c1", event: "order.completed", payload: {} });
    await enqueueBookingWebhookTx(mocks.prisma as any, "c1", "booking.confirmed", {});
    await getCreatorAppointmentQuota("c1");

    expect(mocks.prisma.userSubscription.findFirst).toHaveBeenCalledTimes(4);
    for (const call of mocks.prisma.userSubscription.findFirst.mock.calls) {
      expect(call[0].where).toEqual(
        expect.objectContaining({
          userId: "c1",
          status: { in: ["ACTIVE", "TRIAL"] },
          OR: expect.arrayContaining([
            { billingCycle: "LIFETIME" },
            { currentPeriodEnd: { gt: expect.any(Date) } },
          ]),
        })
      );
    }
  });

  it("3. protects ADMIN role, extends remaining paid days on renewal, keeps ACTIVE on !immediate cancel, and logs late coupon overuse without HTTP 500", async () => {
    const now = new Date("2026-12-05T00:00:00Z");
    const existingEnd = new Date("2026-12-15T00:00:00Z"); // 10 days left
    const periodEnd = new Date("2027-01-04T00:00:00Z"); // +30 days from now

    mocks.prisma.financialInvoice.updateMany.mockResolvedValueOnce({ count: 1 });
    mocks.prisma.subscriptionPlan.findUnique.mockResolvedValueOnce({ id: "plan_pro", slug: "pro" });
    mocks.prisma.userSubscription.findUnique.mockResolvedValueOnce({
      currentPeriodEnd: existingEnd,
      status: "ACTIVE",
      billingCycle: "MONTHLY",
    });
    mocks.prisma.userSubscription.upsert.mockResolvedValueOnce({ id: "sub_admin_1" });
    mocks.prisma.user.findUnique.mockResolvedValueOnce({ role: "ADMIN" });

    await processPaymentSuccess({
      invoiceId: "inv_admin",
      userId: "admin_1",
      planId: "plan_pro",
      billingCycle: "MONTHLY",
      currency: "SAR",
      amountTotal: 79,
      gatewayCode: "mada",
      now,
      periodEnd,
    });

    expect(mocks.prisma.user.update).not.toHaveBeenCalled();
    const upsertCall = mocks.prisma.userSubscription.upsert.mock.calls[0][0];
    expect(new Date(upsertCall.update.currentPeriodEnd).getTime()).toBe(
      existingEnd.getTime() + (periodEnd.getTime() - now.getTime())
    );

    // Non-immediate cancellation keeps ACTIVE for future periodEnd
    mocks.prisma.userSubscription.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
    await processSubscriptionCancellation("u_keep", { immediate: false });
    expect(mocks.prisma.userSubscription.updateMany).toHaveBeenNthCalledWith(1, {
      where: expect.objectContaining({ userId: "u_keep", currentPeriodEnd: { gt: expect.any(Date) } }),
      data: { cancelAtPeriodEnd: true },
    });
    expect(mocks.prisma.user.update).not.toHaveBeenCalled();

    // Late webhook coupon overuse logs FinancialAuditLog and returns 200 instead of 500
    mocks.prisma.paymentGateway.findUnique.mockResolvedValueOnce({ code: "mada", webhookSecret: null });
    mocks.prisma.financialInvoice.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: "inv_late_coupon",
        userId: "u_late",
        planId: "plan_pro",
        billingCycle: "MONTHLY",
        currency: "SAR",
        amountSubtotal: 100,
        discountAmount: 20,
        amountTotal: 92,
        gatewayCode: "mada",
        gatewayTxId: "inv_gw_late",
        couponCode: "ONCE20",
        status: "PENDING",
      });
    mocks.prisma.promotionCoupon.findUnique.mockResolvedValueOnce({ maxUses: 100, maxUsesPerUser: 1 });
    mocks.prisma.financialInvoice.count.mockResolvedValueOnce(1);
    mocks.prisma.financialInvoice.updateMany.mockResolvedValueOnce({ count: 1 });
    mocks.prisma.subscriptionPlan.findUnique.mockResolvedValueOnce({ id: "plan_pro", slug: "pro" });
    mocks.prisma.userSubscription.findUnique.mockResolvedValueOnce(null);
    mocks.prisma.userSubscription.upsert.mockResolvedValueOnce({ id: "sub_late" });
    mocks.prisma.user.findUnique.mockResolvedValueOnce({ role: "USER" });

    const webhookRes = await subWebhookPost(
      new NextRequest("http://localhost:3000/api/subscriptions/webhooks/mada", {
        method: "POST",
        body: JSON.stringify({ id: "pay_late", invoice_id: "inv_gw_late", status: "paid", amount: 9200, currency: "SAR" }),
      }),
      { params: Promise.resolve({ gateway: "mada" }) }
    );
    expect(webhookRes.status).toBe(200);
    expect(mocks.prisma.financialAuditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: "SUBSCRIPTION_COUPON_LATE_OVERUSE", entityId: "inv_late_coupon" }),
      })
    );
    expect(mocks.prisma.promotionCoupon.updateMany).not.toHaveBeenCalled();
  });

  it("4. returns HTTP 400 on invalid/exhausted/held coupon in checkout & validate-coupon and lowercases recurring webhook email", async () => {
    mocks.getServerSession.mockResolvedValue({ user: { id: "u_1", email: "u@example.com" } });
    mocks.prisma.subscriptionPlan.findUnique.mockResolvedValue({
      id: "plan_pro",
      slug: "pro",
      nameAr: "احترافي",
      isActive: true,
      prices: [{ currency: "SAR", billingCycle: "MONTHLY", amount: 100, isActive: true }],
    });
    mocks.prisma.paymentGateway.findFirst.mockResolvedValue({
      code: "mada",
      nameAr: "مدى",
      isEnabled: true,
      isTestMode: true,
      supportedCurrencies: ["SAR"],
    });
    mocks.prisma.currencyConfig.findUnique.mockResolvedValue({ code: "SAR", exchangeRateToUSD: 3.75 });
    mocks.prisma.promotionCoupon.findUnique.mockResolvedValue({
      code: "ONCE50",
      isActive: true,
      discountType: "PERCENTAGE",
      discountValue: 50,
      maxUses: 5,
      usedCount: 0,
      maxUsesPerUser: 1,
      applicablePlanSlugs: ["pro"],
    });
    mocks.prisma.financialInvoice.count.mockResolvedValue(1); // 15m pending hold or prior paid

    const checkoutRes = await subCheckoutPost(
      new NextRequest("http://localhost:3000/api/subscriptions/checkout", {
        method: "POST",
        body: JSON.stringify({ planId: "plan_pro", billingCycle: "MONTHLY", gatewayCode: "mada", couponCode: "ONCE50" }),
      })
    );
    expect(checkoutRes.status).toBe(400);
    expect(mocks.prisma.financialInvoice.create).not.toHaveBeenCalled();

    const validateRes = await validateCouponPost(
      new NextRequest("http://localhost:3000/api/subscriptions/validate-coupon", {
        method: "POST",
        body: JSON.stringify({ code: "ONCE50", planSlug: "pro", amount: 100 }),
      })
    );
    expect(validateRes.status).toBe(400);

    mocks.prisma.courseEnrollment.findFirst.mockResolvedValueOnce({ id: "enr_1" });
    mocks.prisma.courseEnrollment.update.mockResolvedValueOnce({ id: "enr_1", status: "ACTIVE" });
    await handleRecurringSubscriptionWebhook({
      type: "invoice.paid",
      customerEmail: "  Buyer@Example.COM ",
      productId: "prod_1",
    });
    expect(mocks.prisma.courseEnrollment.findFirst).toHaveBeenCalledWith({
      where: { buyerEmail: "buyer@example.com", productId: "prod_1" },
    });
  });

  it("5. expires overdue memberships BEFORE reminders, escapes courseTitle, enforces 8000ms deadline, and exports maxDuration=60 on cron routes", async () => {
    expect(marketingCronRoute.maxDuration).toBe(60);
    expect(dispatchCronRoute.maxDuration).toBe(60);

    const callOrder: string[] = [];
    mocks.prisma.courseEnrollment.updateMany.mockImplementationOnce(async () => {
      callOrder.push("expire_first");
      return { count: 2 };
    });
    mocks.prisma.courseEnrollment.findMany.mockImplementationOnce(async () => {
      callOrder.push("find_reminders");
      return [
        {
          id: "e1",
          buyerEmail: "one@example.com",
          expiresAt: new Date("2026-12-07T00:00:00Z"),
          product: { title: `<script>alert("xss")</script>` },
        },
        {
          id: "e2",
          buyerEmail: "two@example.com",
          expiresAt: new Date("2026-12-07T00:00:00Z"),
          product: { title: "Course 2" },
        },
      ];
    });

    const nowSpy = vi.spyOn(Date, "now");
    let fakeNow = 5_000_000;
    nowSpy.mockImplementation(() => fakeNow);
    mocks.sendTransactionalEmail.mockImplementationOnce(async () => {
      callOrder.push("send_email");
      fakeNow += 8500;
      return { sent: true };
    });
    mocks.prisma.courseEnrollment.update.mockResolvedValueOnce({ id: "e1" });

    const summary = await processMembershipLifecycle();
    nowSpy.mockRestore();

    expect(callOrder).toEqual(["expire_first", "find_reminders", "send_email"]);
    expect(summary.expiredSuspended).toBe(2);
    expect(summary.remindersSent).toBe(1);
    expect(mocks.sendTransactionalEmail).toHaveBeenCalledTimes(1);
    const sentHtml = mocks.sendTransactionalEmail.mock.calls[0][0].html as string;
    expect(sentHtml).toContain("&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;");
    expect(sentHtml).not.toContain("<script>");

    mocks.prisma.courseEnrollment.updateMany.mockResolvedValueOnce({ count: 0 });
    mocks.prisma.courseEnrollment.findMany.mockResolvedValueOnce([]);
    mocks.prisma.userSubscription.findMany.mockResolvedValueOnce([]);
    const cronRes = await marketingCronRoute.POST(
      new NextRequest("http://localhost:3000/api/cron/marketing-automations", {
        method: "POST",
        headers: { authorization: "Bearer c2_cron_secret" },
      })
    );
    expect(cronRes.status).toBe(200);
    const cronJson = await cronRes.json();
    expect(cronJson.subscriptions).toEqual({ expiredCount: 0, canceledCount: 0, downgradedUsersCount: 0 });
  });

  it("6. computes admin MRR from active UserSubscriptions, normalizes sinceDate to UTC midnight, maps LIFETIME/FAILED transactions, and removes SA/synthetic breakdown coercions", async () => {
    mocks.prisma.user.count.mockResolvedValue(10);
    mocks.prisma.link.count.mockResolvedValue(20);
    mocks.prisma.dailyLinkStat.aggregate.mockResolvedValue({ _sum: { clicks: 100 } });
    mocks.prisma.dailyProfileStat.aggregate.mockResolvedValue({ _sum: { views: 200 } });
    mocks.prisma.userSubscription.count.mockResolvedValue(3);
    mocks.prisma.currencyConfig.findMany.mockResolvedValue([
      { code: "SAR", exchangeRateToUSD: 3.75 },
      { code: "USD", exchangeRateToUSD: 1.0 },
    ]);
    mocks.prisma.userSubscription.groupBy.mockResolvedValueOnce([
      { currency: "SAR", billingCycle: "MONTHLY", _sum: { amountPaid: 100 } },
      { currency: "USD", billingCycle: "YEARLY", _sum: { amountPaid: 240 } }, // 240*3.75=900 / 12 = 75 SAR
      { currency: "SAR", billingCycle: "LIFETIME", _sum: { amountPaid: 999 } }, // excluded
    ]);
    mocks.prisma.financialInvoice.groupBy.mockResolvedValue([]);
    mocks.prisma.dailyLinkStat.findMany.mockResolvedValue([]);
    mocks.prisma.user.groupBy.mockResolvedValue([]);
    mocks.prisma.dailyProfileStat.groupBy.mockResolvedValue([]);
    mocks.prisma.digitalOrder.groupBy.mockResolvedValue([]);
    mocks.prisma.user.findMany.mockResolvedValue([]);
    mocks.prisma.financialInvoice.findMany.mockResolvedValue([
      {
        id: "inv_l",
        invoiceNumber: "INV-L",
        amountTotal: 999,
        currency: "SAR",
        gatewayCode: "stripe",
        planId: "plan_pro",
        billingCycle: "LIFETIME",
        status: "FAILED",
        createdAt: new Date("2026-12-05T10:00:00Z"),
        user: { username: "u1", email: "u1@test.com", profile: { displayName: "User 1" } },
      },
    ]);

    const data = await getPlatformAnalyticsData();
    expect(data.mrr).toBe(175);
    expect(data.recentTransactions[0].plan).toBe("PRO_LIFETIME");
    expect(data.recentTransactions[0].status).toBe("FAILED");
    const sinceArg = mocks.prisma.dailyLinkStat.findMany.mock.calls[0][0].where.date.gte as Date;
    expect(sinceArg.getUTCHours()).toBe(0);
    expect(sinceArg.getUTCMinutes()).toBe(0);
    expect(sinceArg.getUTCSeconds()).toBe(0);

    mocks.prisma.linkClick.groupBy.mockImplementation(async (args: { by: string[] }) => {
      if (args.by.includes("country")) return [{ country: null, _count: { _all: 10 } }];
      if (args.by.includes("referer")) return [{ referer: "https://news.ycombinator.com", _count: { _all: 500 } }, { referer: "https://direct.example", _count: { _all: 1 } }];
      return [];
    });
    const breakdown = await aggregateAnalyticsBreakdowns(["l1"], new Date("2026-12-01T00:00:00Z"), {
      includeFallback: true,
    });
    expect(breakdown.countries[0].name).not.toContain("السعودية");
    expect(breakdown.countries[0].name).toBe("UNKNOWN");
    expect(breakdown.trafficSources.some((s) => s.percentage === 70 && s.name.includes("Direct"))).toBe(false);
  });

  it("7. lets any ADMIN resume PARTIAL broadcast with persisted targetAudience & confirmed cursor, and scopes creator unsubscribe", async () => {
    mocks.requireAdminSession.mockResolvedValue({
      authorized: true,
      user: { id: "admin_2", role: "ADMIN", email: "admin2@anlinks.dev" },
    });
    mocks.prisma.newsletterBroadcast.findUnique.mockResolvedValueOnce({
      id: "bc_part_1",
      creatorId: "admin_1",
      status: "PARTIAL",
      lastCursor: "a@test.com",
      sentCount: 1,
      targetAudience: "ALL_USERS",
    });
    mocks.prisma.user.findMany.mockResolvedValueOnce([
      { email: "b@test.com" },
      { email: "c@test.com" },
    ]);
    mocks.prisma.user.count.mockResolvedValueOnce(3);
    mocks.sendTransactionalEmail
      .mockResolvedValueOnce({ sent: true })
      .mockResolvedValueOnce({ sent: false, error: "smtp down" });
    mocks.prisma.newsletterBroadcast.update.mockImplementationOnce(async ({ data }: any) => ({
      id: "bc_part_1",
      ...data,
    }));

    const bcRes = await adminNewsletterPost(
      new NextRequest("http://localhost:3000/api/admin/newsletter", {
        method: "POST",
        body: JSON.stringify({
          action: "broadcast",
          subject: "تحديث",
          content: "محتوى",
          resumeBroadcastId: "bc_part_1",
        }),
      })
    );
    expect(bcRes.status).toBe(200);
    const bcJson = await bcRes.json();
    expect(bcJson.partial).toBe(true);
    expect(bcJson.broadcast.status).toBe("PARTIAL");
    expect(bcJson.broadcast.lastCursor).toBe("b@test.com");
    expect(bcJson.broadcast.targetAudience).toBe("ALL_USERS");
    expect(bcJson.broadcast.sentCount).toBe(2);

    const creatorSig = createUnsubscribeSignature("creator_77", "fan@example.com");
    mocks.prisma.creatorSubscriber.updateMany.mockResolvedValueOnce({ count: 1 });
    const unsubRes = await newsletterUnsubGet(
      new NextRequest(
        `http://localhost:3000/api/newsletter/unsubscribe?email=fan%40example.com&creatorId=creator_77&sig=${encodeURIComponent(creatorSig)}`
      )
    );
    expect(unsubRes.status).toBe(200);
    expect(mocks.prisma.creatorSubscriber.updateMany).toHaveBeenCalledWith({
      where: { creatorId: "creator_77", email: "fan@example.com" },
      data: { status: "UNSUBSCRIBED" },
    });
    expect(mocks.prisma.user.updateMany).not.toHaveBeenCalled();
  });
});
