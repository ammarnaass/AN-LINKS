import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const {
  mockPrisma,
  mockRefundLive,
  mockRecordAffiliate,
  mockRequireAdmin,
} = vi.hoisted(() => ({
  mockPrisma: {
    $transaction: vi.fn(),
    user: { findUnique: vi.fn() },
    profile: { findUnique: vi.fn() },
    digitalProduct: { findFirst: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
    digitalOrder: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      count: vi.fn(),
      aggregate: vi.fn(),
    },
    appointmentBooking: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    consultationService: { count: vi.fn(), findMany: vi.fn() },
    nfcCardOrder: { findFirst: vi.fn() },
    paymentGateway: { findFirst: vi.fn(), findUnique: vi.fn() },
    userSubscription: { findFirst: vi.fn() },
    payoutRequest: { findMany: vi.fn() },
    affiliateCommissionLog: { findMany: vi.fn(), aggregate: vi.fn() },
    creatorLedgerEntry: { findFirst: vi.fn(), findMany: vi.fn(), upsert: vi.fn() },
    currencyConfig: { findMany: vi.fn() },
    financialAuditLog: { findFirst: vi.fn(), create: vi.fn() },
    financialInvoice: { findFirst: vi.fn() },
    creatorSubscriber: { upsert: vi.fn() },
    courseEnrollment: { findUnique: vi.fn(), upsert: vi.fn() },
  },
  mockRefundLive: vi.fn(),
  mockRecordAffiliate: vi.fn(),
  mockRequireAdmin: vi.fn(),
}));

vi.mock("@/shared/db", () => ({ prisma: mockPrisma }));
vi.mock("@/shared/lib/rate-limiter", () => ({
  enforceRateLimitAsync: vi.fn().mockResolvedValue(null),
}));
vi.mock("@/shared/lib/background-task", () => ({
  runInBackground: vi.fn(async (fn: () => Promise<unknown>) => fn()),
}));
vi.mock("@/features/admin/server/admin.guard", () => ({
  requireAdminSession: mockRequireAdmin,
}));
vi.mock("@/features/payments/services/psp-refund.service", () => ({
  refundLivePspPayment: mockRefundLive,
  resolveRefundTargetId: vi.fn(),
}));
vi.mock("@/features/affiliate/server/creator-affiliate.service", () => ({
  recordAffiliateConversionIfAttributed: mockRecordAffiliate,
}));
vi.mock("@/features/webhooks/server", () => ({
  enqueueWebhookEvent: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@/features/notifications/server/web-push.service", () => ({
  notifyNewSale: vi.fn().mockResolvedValue(undefined),
  notifyNewBooking: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@/features/notifications/server/whatsapp-cloud.service", () => ({
  sendWhatsAppMessage: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@/features/crm/server/audience-crm.service", () => ({
  upsertAudienceCustomer: vi.fn().mockResolvedValue(undefined),
}));

import { POST as paymentsWebhookPost } from "@/app/api/payments/webhook/[gateway]/route";
import { POST as bioCheckoutPost } from "@/app/api/bio/[username]/checkout/route";
import { GET as adminBookingsGet } from "@/app/api/admin/bookings/route";
import { runPaidOrderSideEffects } from "@/features/products/server/checkout-fulfillment.service";
import { computeBalanceWithDb } from "@/features/settings/server/payout-balance.helper";
import { getCreatorBookingsOverview } from "@/features/appointments/server/bookings.service";

describe("Audit v6 Task 1 (P0): Late Booking/Stock Refunds, Sandbox Affiliate Guard & Zero-Booking Ledger", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireAdmin.mockResolvedValue({ authorized: true, user: { id: "admin_1" } });
    mockRecordAffiliate.mockResolvedValue({ id: "conv_1" });
    mockPrisma.financialInvoice.findFirst.mockResolvedValue(null);
    mockPrisma.digitalOrder.findFirst.mockResolvedValue(null);
    mockPrisma.digitalOrder.findMany.mockResolvedValue([]);
    mockPrisma.digitalOrder.count.mockResolvedValue(0);
    mockPrisma.nfcCardOrder.findFirst.mockResolvedValue(null);
    mockPrisma.userSubscription.findFirst.mockResolvedValue(null);
    mockPrisma.currencyConfig.findMany.mockResolvedValue([]);
    mockPrisma.financialAuditLog.findFirst.mockResolvedValue(null);
    mockPrisma.financialAuditLog.create.mockResolvedValue({ id: "aud_1" });
    mockPrisma.creatorLedgerEntry.findFirst.mockResolvedValue(null);
    mockPrisma.creatorLedgerEntry.findMany.mockResolvedValue([]);
    mockPrisma.payoutRequest.findMany.mockResolvedValue([]);
    mockPrisma.affiliateCommissionLog.findMany.mockResolvedValue([]);
    mockPrisma.$transaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) =>
      fn(mockPrisma)
    );
  });

  describe("P0-1: Late Booking Payment Auto-Refund", () => {
    it("auto-refunds a live EXPIRED booking on late paid webhook, logs audit, and returns 200 without ignored:true", async () => {
      const expiredBooking = {
        id: "bk_exp_late_1",
        creatorId: "cr_1",
        serviceId: "srv_1",
        status: "EXPIRED",
        isSandbox: false,
        amountPaid: 200,
        creatorNetAmount: 180,
        gatewayCode: "stripe",
        paymentId: "pi_late_exp_1",
        clientReferenceId: "bk_ref_exp_1",
        service: { title: "Consult", currency: "SAR", bufferMinutes: 0 },
      };

      mockPrisma.paymentGateway.findUnique
        .mockResolvedValueOnce({ code: "stripe", webhookSecret: null, secretKeyEncrypted: "enc_s" })
        .mockResolvedValueOnce({ isTestMode: false, secretKeyEncrypted: "enc_s" });
      mockPrisma.appointmentBooking.findFirst.mockResolvedValueOnce(expiredBooking);
      mockPrisma.appointmentBooking.findUnique.mockResolvedValueOnce(expiredBooking);
      mockPrisma.appointmentBooking.updateMany.mockResolvedValue({ count: 1 });
      mockRefundLive.mockResolvedValueOnce({ ok: true });

      const req = new NextRequest("https://anlinks.dev/api/payments/webhook/stripe", {
        method: "POST",
        body: JSON.stringify({
          type: "checkout.session.completed",
          data: {
            object: {
              id: "cs_exp_1",
              payment_intent: "pi_late_exp_1",
              client_reference_id: "bk_ref_exp_1",
              payment_status: "paid",
              amount_total: 20000,
              currency: "sar",
            },
          },
        }),
      });

      const res = await paymentsWebhookPost(req, { params: Promise.resolve({ gateway: "stripe" }) });
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.ignored).not.toBe(true);
      expect(data.lateRefunded).toBe(true);
      expect(mockRefundLive).toHaveBeenCalledTimes(1);
      expect(mockRefundLive).toHaveBeenCalledWith(
        expect.objectContaining({
          gatewayCode: "stripe",
          providerTxId: "pi_late_exp_1",
          amount: 200,
        })
      );
      expect(mockPrisma.appointmentBooking.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "bk_exp_late_1", status: "REFUND_PENDING" },
          data: expect.objectContaining({ status: "CANCELLED" }),
        })
      );
      expect(mockPrisma.financialAuditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: "BOOKING_LATE_PAYMENT_REFUNDED",
            entity: "AppointmentBooking",
            entityId: "bk_exp_late_1",
          }),
        })
      );
    });

    it("is idempotent on duplicate late webhooks when BOOKING_LATE_PAYMENT_REFUNDED already exists", async () => {
      const cancelledBooking = {
        id: "bk_dup_1",
        creatorId: "cr_1",
        status: "CANCELLED",
        isSandbox: false,
        amountPaid: 200,
        gatewayCode: "stripe",
        paymentId: "pi_dup_1",
        clientReferenceId: "bk_ref_dup_1",
        service: { currency: "SAR" },
      };

      mockPrisma.paymentGateway.findUnique.mockResolvedValueOnce({
        code: "stripe",
        webhookSecret: null,
      });
      mockPrisma.appointmentBooking.findFirst.mockResolvedValueOnce(cancelledBooking);
      mockPrisma.appointmentBooking.findUnique.mockResolvedValueOnce(cancelledBooking);
      mockPrisma.financialAuditLog.findFirst.mockResolvedValueOnce({ id: "aud_existing" });

      const req = new NextRequest("https://anlinks.dev/api/payments/webhook/stripe", {
        method: "POST",
        body: JSON.stringify({
          type: "checkout.session.completed",
          data: {
            object: {
              id: "cs_dup_1",
              payment_intent: "pi_dup_1",
              client_reference_id: "bk_ref_dup_1",
              payment_status: "paid",
              amount_total: 20000,
              currency: "sar",
            },
          },
        }),
      });

      const res = await paymentsWebhookPost(req, { params: Promise.resolve({ gateway: "stripe" }) });
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.lateRefunded).not.toBe(true);
      expect(mockRefundLive).not.toHaveBeenCalled();
    });

    it("reverts status and logs BOOKING_LATE_PAYMENT_REFUND_FAILED when late PSP refund fails", async () => {
      const cancelledBooking = {
        id: "bk_fail_1",
        creatorId: "cr_1",
        status: "CANCELLED",
        isSandbox: false,
        amountPaid: 150,
        gatewayCode: "stripe",
        paymentId: "pi_fail_1",
        clientReferenceId: "bk_ref_fail_1",
        service: { currency: "SAR" },
      };

      mockPrisma.paymentGateway.findUnique
        .mockResolvedValueOnce({ code: "stripe", webhookSecret: null })
        .mockResolvedValueOnce({ isTestMode: false, secretKeyEncrypted: "enc_s" });
      mockPrisma.appointmentBooking.findFirst.mockResolvedValueOnce(cancelledBooking);
      mockPrisma.appointmentBooking.findUnique.mockResolvedValueOnce(cancelledBooking);
      mockPrisma.appointmentBooking.updateMany.mockResolvedValue({ count: 1 });
      mockRefundLive.mockResolvedValueOnce({ ok: false, error: "PSP_DOWN" });

      const req = new NextRequest("https://anlinks.dev/api/payments/webhook/stripe", {
        method: "POST",
        body: JSON.stringify({
          type: "checkout.session.completed",
          data: {
            object: {
              id: "cs_fail_1",
              payment_intent: "pi_fail_1",
              client_reference_id: "bk_ref_fail_1",
              payment_status: "paid",
              amount_total: 15000,
              currency: "sar",
            },
          },
        }),
      });

      const res = await paymentsWebhookPost(req, { params: Promise.resolve({ gateway: "stripe" }) });
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.ignored).not.toBe(true);
      expect(mockPrisma.appointmentBooking.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "bk_fail_1", status: "REFUND_PENDING" },
          data: { status: "CANCELLED" },
        })
      );
      expect(mockPrisma.financialAuditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: "BOOKING_LATE_PAYMENT_REFUND_FAILED",
            entityId: "bk_fail_1",
          }),
        })
      );
    });
  });

  describe("P0-2: Parent DigitalOrder STOCK_EXHAUSTED Auto-Refund", () => {
    it("claims parent + pending child bumps to REFUND_PENDING, refunds captured gross via PSP, marks REFUNDED, and returns HTTP 200", async () => {
      const parentOrder = {
        id: "ord_oos_parent",
        productId: "prod_lim_1",
        creatorId: "cr_1",
        buyerEmail: "buyer@example.com",
        amount: 100,
        currency: "SAR",
        status: "PENDING",
        gatewayCode: "stripe",
        gatewayTxId: "cs_oos_1",
        clientReferenceId: "ord_ref_oos_1",
        isSandbox: false,
        creatorNetAmount: 90,
        createdAt: new Date(),
        product: {
          id: "prod_lim_1",
          title: "Limited Pack",
          productType: "DIGITAL",
          stockLimit: 1,
        },
      };
      const childBump = {
        id: "ord_oos_bump",
        parentOrderId: "ord_oos_parent",
        amount: 50,
        status: "PENDING",
      };

      mockPrisma.paymentGateway.findUnique
        .mockResolvedValueOnce({ code: "stripe", webhookSecret: null })
        .mockResolvedValueOnce({ isTestMode: false, secretKeyEncrypted: "enc_s" });
      mockPrisma.digitalOrder.findFirst.mockResolvedValueOnce(parentOrder);
      mockPrisma.digitalOrder.findMany.mockResolvedValueOnce([childBump]);

      const tx = {
        digitalOrder: {
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
          update: vi.fn().mockResolvedValue({ ...parentOrder, status: "PAID" }),
          findMany: vi.fn().mockResolvedValue([]),
        },
        digitalProduct: {
          updateMany: vi.fn().mockResolvedValue({ count: 0 }),
          update: vi.fn(),
        },
        creatorLedgerEntry: { upsert: vi.fn() },
      };
      mockPrisma.$transaction.mockImplementationOnce(async (fn: (t: typeof tx) => Promise<unknown>) =>
        fn(tx)
      );
      mockPrisma.digitalOrder.updateMany.mockResolvedValue({ count: 1 });
      mockRefundLive.mockResolvedValueOnce({ ok: true });

      const req = new NextRequest("https://anlinks.dev/api/payments/webhook/stripe", {
        method: "POST",
        body: JSON.stringify({
          type: "checkout.session.completed",
          data: {
            object: {
              id: "cs_oos_1",
              payment_intent: "pi_oos_1",
              client_reference_id: "ord_ref_oos_1",
              payment_status: "paid",
              amount_total: 15000,
              currency: "sar",
            },
          },
        }),
      });

      const res = await paymentsWebhookPost(req, { params: Promise.resolve({ gateway: "stripe" }) });
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.outOfStockRefunded).toBe(true);
      expect(mockRefundLive).toHaveBeenCalledWith(
        expect.objectContaining({
          gatewayCode: "stripe",
          providerTxId: "pi_oos_1",
          amount: 150,
        })
      );
      expect(mockPrisma.digitalOrder.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: [{ id: "ord_oos_parent" }, { parentOrderId: "ord_oos_parent" }],
            status: "REFUND_PENDING",
          }),
          data: { status: "REFUNDED" },
        })
      );
    });

    it("audits ORDER_OUT_OF_STOCK_REFUND_FAILED and returns HTTP 200 when PSP refund fails", async () => {
      const parentOrder = {
        id: "ord_oos_fail",
        productId: "prod_lim_2",
        creatorId: "cr_1",
        buyerEmail: "buyer@example.com",
        amount: 100,
        currency: "SAR",
        status: "PENDING",
        gatewayCode: "stripe",
        gatewayTxId: "cs_oos_fail",
        clientReferenceId: "ord_ref_oos_fail",
        isSandbox: false,
        creatorNetAmount: 90,
        createdAt: new Date(),
        product: {
          id: "prod_lim_2",
          title: "Limited Pack 2",
          productType: "DIGITAL",
          stockLimit: 1,
        },
      };

      mockPrisma.paymentGateway.findUnique
        .mockResolvedValueOnce({ code: "stripe", webhookSecret: null })
        .mockResolvedValueOnce({ isTestMode: false, secretKeyEncrypted: "enc_s" });
      mockPrisma.digitalOrder.findFirst.mockResolvedValueOnce(parentOrder);
      mockPrisma.digitalOrder.findMany.mockResolvedValueOnce([]);

      const tx = {
        digitalOrder: {
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
          update: vi.fn().mockResolvedValue({ ...parentOrder, status: "PAID" }),
          findMany: vi.fn().mockResolvedValue([]),
        },
        digitalProduct: {
          updateMany: vi.fn().mockResolvedValue({ count: 0 }),
          update: vi.fn(),
        },
        creatorLedgerEntry: { upsert: vi.fn() },
      };
      mockPrisma.$transaction.mockImplementationOnce(async (fn: (t: typeof tx) => Promise<unknown>) =>
        fn(tx)
      );
      mockPrisma.digitalOrder.updateMany.mockResolvedValue({ count: 1 });
      mockRefundLive.mockResolvedValueOnce({ ok: false, error: "STRIPE_TIMEOUT" });

      const req = new NextRequest("https://anlinks.dev/api/payments/webhook/stripe", {
        method: "POST",
        body: JSON.stringify({
          type: "checkout.session.completed",
          data: {
            object: {
              id: "cs_oos_fail",
              payment_intent: "pi_oos_fail",
              client_reference_id: "ord_ref_oos_fail",
              payment_status: "paid",
              amount_total: 10000,
              currency: "sar",
            },
          },
        }),
      });

      const res = await paymentsWebhookPost(req, { params: Promise.resolve({ gateway: "stripe" }) });
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.outOfStockRefunded).toBe(false);
      expect(mockPrisma.financialAuditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: "ORDER_OUT_OF_STOCK_REFUND_FAILED",
            entity: "DigitalOrder",
            entityId: "ord_oos_fail",
          }),
        })
      );
    });
  });

  describe("P0-3: Block Sandbox / Zero-Amount Affiliate Credits", () => {
    it("never calls recordAffiliateConversionIfAttributed for sandbox or zero-amount orders in runPaidOrderSideEffects", async () => {
      await runPaidOrderSideEffects({
        orderId: "ord_sbx_1",
        createdAt: new Date(),
        creatorId: "cr_1",
        productId: "prod_1",
        productTitle: "Ebook",
        productType: "DIGITAL",
        buyerEmail: "buyer@example.com",
        amount: 100,
        currency: "SAR",
        gatewayCode: "moyasar",
        isSandbox: true,
        hasOrderBump: false,
        affiliateCode: "AFF20",
      });

      await runPaidOrderSideEffects({
        orderId: "ord_zero_1",
        createdAt: new Date(),
        creatorId: "cr_1",
        productId: "prod_2",
        productTitle: "Free Guide",
        productType: "DIGITAL",
        buyerEmail: "buyer@example.com",
        amount: 0,
        currency: "SAR",
        gatewayCode: "free",
        isSandbox: false,
        hasOrderBump: false,
        affiliateCode: "AFF20",
      });

      expect(mockRecordAffiliate).not.toHaveBeenCalled();
    });

    it("strips affiliateCode and skips affiliate attribution on sandbox checkout in POST /api/bio/[username]/checkout", async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: "cr_1",
        isSuspended: false,
        profile: { whatsappAlertsEnabled: false },
      });
      mockPrisma.digitalProduct.findFirst.mockResolvedValueOnce({
        id: "prod_1",
        creatorId: "cr_1",
        title: "Paid Guide",
        price: 100,
        currency: "SAR",
        productType: "DIGITAL",
        isActive: true,
        isOrderBumpActive: false,
        bundleProductIds: [],
        fileUrl: "https://cdn.example/guide.pdf",
      });
      mockPrisma.paymentGateway.findFirst.mockResolvedValueOnce({
        code: "moyasar",
        isEnabled: true,
        isTestMode: true,
        feePercentage: 2.5,
        feeFixed: 1,
      });
      const createdOrder = {
        id: "ord_sbx_chk",
        productId: "prod_1",
        creatorId: "cr_1",
        buyerEmail: "buyer@example.com",
        buyerPhone: null,
        amount: 100,
        currency: "SAR",
        status: "PAID",
        isSandbox: true,
        deliveryUrl: "https://cdn.example/guide.pdf",
        createdAt: new Date(),
      };
      mockPrisma.digitalOrder.create.mockResolvedValueOnce(createdOrder);

      const req = new NextRequest("https://anlinks.dev/api/bio/creator/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie: "anlinks_ref=AFF20" },
        body: JSON.stringify({
          productId: "prod_1",
          buyerEmail: "buyer@example.com",
          gatewayCode: "moyasar",
        }),
      });

      const res = await bioCheckoutPost(req, { params: Promise.resolve({ username: "creator" }) });
      expect(res.status).toBe(200);
      expect(mockPrisma.digitalOrder.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ affiliateCode: null }),
        })
      );
      expect(mockRecordAffiliate).not.toHaveBeenCalled();
    });
  });

  describe("P0-4: Zero-Booking Phantom Payout Balance Guard", () => {
    it("does not fall back to live service.price when amountPaid === 0 in computeBalanceWithDb, getCreatorBookingsOverview, or GET /api/admin/bookings", async () => {
      mockPrisma.digitalOrder.findMany.mockResolvedValueOnce([]);
      mockPrisma.appointmentBooking.findMany.mockResolvedValueOnce([
        {
          amountPaid: 0,
          creatorNetAmount: 0,
          isSandbox: false,
          service: { price: 10000, currency: "SAR" },
        },
      ]);

      const bal = await computeBalanceWithDb(mockPrisma as never, "cr_1");
      expect(bal.grossSales).toBe(0);
      expect(bal.storeNetEarnings).toBe(0);
      expect(bal.availableBalance).toBe(0);

      mockPrisma.appointmentBooking.findMany.mockResolvedValueOnce([
        {
          id: "bk_free_1",
          status: "CONFIRMED",
          startTime: new Date("2028-01-01T10:00:00Z"),
          isSandbox: false,
          amountPaid: 0,
          creatorNetAmount: 0,
          service: { price: 10000, currency: "SAR" },
        },
      ]);
      mockPrisma.consultationService.findMany.mockResolvedValueOnce([{ currency: "SAR" }]);

      const overview = await getCreatorBookingsOverview("cr_1");
      expect(overview.stats.totalRevenue).toBe(0);
      expect(overview.stats.netRevenue).toBe(0);

      mockPrisma.appointmentBooking.findMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([
          {
            amountPaid: 0,
            platformCommission: 0,
            status: "COMPLETED",
            service: { price: 10000, currency: "SAR" },
          },
        ]);
      mockPrisma.consultationService.count.mockResolvedValueOnce(1);

      const adminRes = await adminBookingsGet(
        new NextRequest("https://anlinks.dev/api/admin/bookings")
      );
      const adminData = await adminRes.json();
      expect(adminRes.status).toBe(200);
      expect(adminData.stats.totalGmvSar).toBe(0);
    });
  });
});
