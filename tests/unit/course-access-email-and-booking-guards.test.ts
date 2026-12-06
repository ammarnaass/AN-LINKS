import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { afterMock } = vi.hoisted(() => ({ afterMock: vi.fn() }));
vi.mock("next/server", async () => {
  const actual = await vi.importActual<typeof import("next/server")>("next/server");
  return { ...actual, after: afterMock };
});

vi.mock("@/shared/lib/rate-limiter", () => ({ enforceRateLimitAsync: vi.fn().mockResolvedValue(null) }));
vi.mock("@/shared/lib/mailer", () => ({
  sendTransactionalEmail: vi.fn().mockResolvedValue({ sent: true, provider: "resend" }),
}));
vi.mock("@/features/webhooks/server", () => ({ enqueueWebhookEvent: vi.fn().mockResolvedValue([]) }));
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
vi.mock("@/features/affiliate/server/creator-affiliate-conversion.helper", async (orig) => {
  const actual = await orig<typeof import("@/features/affiliate/server/creator-affiliate-conversion.helper")>();
  return { ...actual, recordAffiliateConversionIfAttributed: vi.fn().mockResolvedValue(null) };
});
vi.mock("@/features/appointments/server/booking-notifications.service", () => ({
  enqueueBookingWebhookTx: vi.fn().mockResolvedValue(undefined),
  dispatchBookingSideEffects: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@/features/appointments/server/calendar-trigger.service", () => ({
  triggerCalendarSyncAsync: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@/features/courses/server/course-enrollment.service", async (orig) => {
  const actual = await orig<typeof import("@/features/courses/server/course-enrollment.service")>();
  return { ...actual, provisionCourseEnrollment: vi.fn() };
});
vi.mock("@/features/products/server/bundle-fulfillment.service", () => ({
  fulfillBundleDeliverables: vi.fn(),
}));
vi.mock("@/shared/db", () => ({
  prisma: {
    $transaction: vi.fn(),
    user: { findUnique: vi.fn() },
    digitalProduct: { findFirst: vi.fn(), update: vi.fn() },
    digitalOrder: { findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn() },
    paymentGateway: { findFirst: vi.fn(), findUnique: vi.fn() },
    userSubscription: { findFirst: vi.fn().mockResolvedValue(null) },
    financialInvoice: { findFirst: vi.fn().mockResolvedValue(null) },
    appointmentBooking: { findFirst: vi.fn(), findMany: vi.fn().mockResolvedValue([]), update: vi.fn() },
    creatorLedgerEntry: { upsert: vi.fn() },
    currencyConfig: { findMany: vi.fn().mockResolvedValue([]) },
  },
}));

import { prisma } from "@/shared/db";
import { sendTransactionalEmail } from "@/shared/lib/mailer";
import { provisionCourseEnrollment } from "@/features/courses/server/course-enrollment.service";
import { fulfillBundleDeliverables } from "@/features/products/server/bundle-fulfillment.service";
import { runPaidOrderSideEffects } from "@/features/products/server/checkout-fulfillment.service";
import { captureDigitalOrderByGatewayTxId } from "@/features/payments/services/payment-capture.service";
import { confirmPendingBookingAtomic } from "@/features/appointments/server/booking-capture.service";
import { recordAffiliateConversionIfAttributed } from "@/features/affiliate/server/creator-affiliate-conversion.helper";
import { POST as bioCheckoutPost } from "@/app/api/bio/[username]/checkout/route";
import { POST as paymentsWebhookPost } from "@/app/api/payments/webhook/[gateway]/route";

describe("Round 1 Fixes: Course Access Email, Immediate DeliveryUrl, Sandbox Booking Guard & 409 Webhook", () => {
  beforeEach(() => vi.clearAllMocks());

  it("sends transactional access email with rotated portalUrl for direct COURSE and BUNDLE course deliverables", async () => {
    const scheduled: Array<() => Promise<unknown>> = [];
    afterMock.mockImplementation((fn: () => Promise<unknown>) => { scheduled.push(fn); });

    vi.mocked(provisionCourseEnrollment).mockResolvedValueOnce({
      enrollment: { id: "enr_1" } as any,
      rawToken: "tok_fresh_1",
      portalUrl: "/learn/course_1?token=tok_fresh_1",
    });

    await runPaidOrderSideEffects({
      orderId: "ord_c_1", createdAt: new Date(), creatorId: "cr_1",
      productId: "course_1", productTitle: "دورة متقدمة", productType: "COURSE",
      buyerEmail: "student@example.com", amount: 150, currency: "SAR",
      gatewayCode: "mada", isSandbox: false, hasOrderBump: false,
    });
    for (const fn of scheduled.splice(0)) await fn();

    expect(sendTransactionalEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "student@example.com",
        html: expect.stringContaining("/learn/course_1?token=tok_fresh_1"),
      })
    );

    vi.mocked(fulfillBundleDeliverables).mockResolvedValueOnce([
      { productId: "sub_c_1", productTitle: "دورة الباقة", productType: "COURSE", accessUrl: "/learn/sub_c_1?token=bundle_tok" },
    ]);

    await runPaidOrderSideEffects({
      orderId: "ord_b_1", createdAt: new Date(), creatorId: "cr_1",
      productId: "bundle_1", productTitle: "باقة شاملة", productType: "BUNDLE",
      bundleProductIds: ["sub_c_1"], buyerEmail: "bundle@example.com",
      amount: 250, currency: "SAR", gatewayCode: "mada", isSandbox: false, hasOrderBump: false,
    });
    for (const fn of scheduled.splice(0)) await fn();

    expect(sendTransactionalEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "bundle@example.com",
        html: expect.stringContaining("/learn/sub_c_1?token=bundle_tok"),
      })
    );
  });

  it("persists deliveryUrl on DigitalOrder for immediate COURSE checkout and live BUNDLE capture", async () => {
    afterMock.mockImplementation(() => {});
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
      id: "cr_1", isSuspended: false, profile: { whatsappAlertsEnabled: false },
    } as any);
    vi.mocked(prisma.digitalProduct.findFirst).mockResolvedValueOnce({
      id: "course_free", creatorId: "cr_1", title: "دورة مجانية", price: 0, currency: "SAR",
      productType: "COURSE", isActive: true, bundleProductIds: [],
    } as any);
    vi.mocked(prisma.$transaction).mockImplementationOnce(async (cb: any) =>
      cb({
        digitalOrder: { create: vi.fn().mockResolvedValue({ id: "ord_imm_1", createdAt: new Date(), deliveryUrl: null }) },
        digitalProduct: { update: vi.fn(), updateMany: vi.fn() },
        creatorLedgerEntry: { upsert: vi.fn() },
      })
    );
    vi.mocked(provisionCourseEnrollment).mockResolvedValueOnce({
      enrollment: { id: "enr_imm" } as any,
      rawToken: "tok_imm",
      portalUrl: "/learn/course_free?token=tok_imm",
    });
    vi.mocked(prisma.digitalOrder.update).mockResolvedValue({} as any);

    const res = await bioCheckoutPost(
      new NextRequest("http://localhost:3000/api/bio/ammar/checkout", {
        method: "POST",
        body: JSON.stringify({ productId: "course_free", buyerEmail: "free@example.com" }),
      }),
      { params: Promise.resolve({ username: "ammar" }) }
    );
    expect(res.status).toBe(200);
    expect(prisma.digitalOrder.update).toHaveBeenCalledWith({
      where: { id: "ord_imm_1" },
      data: { deliveryUrl: "/learn/course_free?token=tok_imm" },
    });

    const bundleOrder = {
      id: "ord_live_b", productId: "prod_b", creatorId: "cr_1", buyerEmail: "b@e.com",
      amount: 200, currency: "SAR", status: "PENDING", isSandbox: false, creatorNetAmount: 190,
      createdAt: new Date(),
      product: { id: "prod_b", title: "باقة", productType: "BUNDLE", bundleProductIds: ["c_sub"], fileUrl: null, vaultAssetKey: null },
    };
    vi.mocked(prisma.digitalOrder.findFirst).mockResolvedValueOnce(bundleOrder as any);
    vi.mocked(prisma.digitalOrder.findMany).mockResolvedValueOnce([] as any);
    vi.mocked(prisma.$transaction).mockImplementationOnce(async (cb: any) =>
      cb({
        digitalOrder: { updateMany: vi.fn().mockResolvedValue({ count: 1 }), update: vi.fn().mockResolvedValue({ ...bundleOrder, status: "PAID" }), findMany: vi.fn().mockResolvedValue([]) },
        digitalProduct: { update: vi.fn() },
        creatorLedgerEntry: { upsert: vi.fn() },
      })
    );
    vi.mocked(fulfillBundleDeliverables).mockResolvedValueOnce([
      { productId: "c_sub", productTitle: "دورة", productType: "COURSE", accessUrl: "/learn/c_sub?token=live_b_tok" },
    ]);

    const cap = await captureDigitalOrderByGatewayTxId("tx_bundle_live");
    expect((cap as any)?.bundleDeliverables).toHaveLength(1);
    expect(prisma.digitalOrder.update).toHaveBeenCalledWith({
      where: { id: "ord_live_b" },
      data: { deliveryUrl: "/learn/c_sub?token=live_b_tok" },
    });
  });

  it("blocks affiliate attribution on sandbox bookings and maps SLOT_NO_LONGER_AVAILABLE to HTTP 409", async () => {
    const scheduled: Array<() => Promise<unknown>> = [];
    afterMock.mockImplementation((fn: () => Promise<unknown>) => { scheduled.push(fn); });

    const sandboxBooking = {
      id: "book_sbx", creatorId: "cr_1", serviceId: "srv_1", clientName: "S", clientEmail: "s@e.com",
      clientPhone: null, startTime: new Date("2028-06-15T10:00:00Z"), endTime: new Date("2028-06-15T10:30:00Z"),
      amountPaid: 100, creatorNetAmount: 0, bufferMinutes: 0, isSandbox: true, status: "PENDING_PAYMENT",
      affiliateCode: "PARTNER20", meetingUrl: null,
      service: { title: "S", currency: "SAR", bufferMinutes: 0 },
      creator: { email: "c@e.com", username: "c1", profile: { displayName: "C", timezone: "UTC", whatsappAlertsEnabled: false } },
    };
    vi.mocked(prisma.$transaction).mockImplementationOnce((cb: any) => cb({
      $executeRawUnsafe: vi.fn().mockResolvedValue(1),
      appointmentBooking: {
        findFirst: vi.fn().mockResolvedValue(sandboxBooking),
        findUnique: vi.fn().mockResolvedValue(sandboxBooking),
        findMany: vi.fn().mockResolvedValue([]),
        update: vi.fn().mockResolvedValue({ ...sandboxBooking, status: "CONFIRMED", lockedUntil: null }),
      },
      creatorLedgerEntry: { upsert: vi.fn() },
    }));
    await confirmPendingBookingAtomic("pay_sbx");
    for (const fn of scheduled.splice(0)) await fn();
    expect(recordAffiliateConversionIfAttributed).not.toHaveBeenCalled();

    vi.mocked(prisma.paymentGateway.findUnique).mockResolvedValueOnce({ code: "stripe", webhookSecret: null } as any);
    vi.mocked(prisma.digitalOrder.findFirst).mockResolvedValueOnce(null);
    const conflictBooking = { ...sandboxBooking, isSandbox: false };
    vi.mocked(prisma.$transaction).mockImplementationOnce((cb: any) => cb({
      $executeRawUnsafe: vi.fn().mockResolvedValue(1),
      appointmentBooking: {
        findFirst: vi.fn().mockResolvedValue(conflictBooking),
        findUnique: vi.fn().mockResolvedValue(conflictBooking),
        findMany: vi.fn().mockResolvedValue([{ id: "book_other", startTime: conflictBooking.startTime, endTime: conflictBooking.endTime, status: "CONFIRMED", lockedUntil: null, bufferMinutes: 0 }]),
      },
    }));

    const webhookRes = await paymentsWebhookPost(
      new NextRequest("http://localhost:3000/api/payments/webhook/stripe", {
        method: "POST",
        body: JSON.stringify({ type: "checkout.session.completed", data: { object: { id: "cs_conflict", payment_status: "paid", amount_total: 10000, currency: "sar" } } }),
      }),
      { params: Promise.resolve({ gateway: "stripe" }) }
    );
    expect(webhookRes.status).toBe(409);
  });
});
