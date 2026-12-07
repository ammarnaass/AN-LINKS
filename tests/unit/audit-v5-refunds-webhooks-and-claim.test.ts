import crypto from "node:crypto";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { mockPrisma, mockRefundLive } = vi.hoisted(() => ({
  mockPrisma: {
    paymentGateway: { findUnique: vi.fn() },
    financialInvoice: { findUnique: vi.fn(), update: vi.fn() },
    appointmentBooking: { update: vi.fn(), updateMany: vi.fn(), findFirst: vi.fn() },
    creatorLedgerEntry: { upsert: vi.fn() },
    financialAuditLog: { create: vi.fn() },
    affiliateCommissionLog: { findMany: vi.fn(), updateMany: vi.fn() },
    user: { findUnique: vi.fn() },
    digitalOrder: { findFirst: vi.fn() },
    $transaction: vi.fn(),
  },
  mockRefundLive: vi.fn(),
}));

vi.mock("@/shared/db", () => ({ prisma: mockPrisma }));
vi.mock("@/features/payments/services/psp-refund.service", () => ({
  refundLivePspPayment: mockRefundLive,
}));
vi.mock("@/shared/lib/rate-limiter", () => ({
  enforceRateLimitAsync: vi.fn().mockResolvedValue(null),
}));

import { finalizePaidBookingCancelWithRefund } from "@/features/appointments/server/booking-lock.helper";
import { refundAdminInvoice } from "@/features/admin/server/financials/invoices.service";
import { verifyGatewayWebhookAuth } from "@/features/payments/services/psp-webhooks.service";
import { POST as claimPost } from "@/app/api/bio/[username]/checkout/claim/route";

describe("Plan 7 Task 2: Currency Refunds, Invoice Status Guard, Webhook Signatures & Claim Hardening", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.$transaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) => fn(mockPrisma));
  });

  it("propagates non-SAR service.currency in finalizePaidBookingCancelWithRefund", async () => {
    mockPrisma.paymentGateway.findUnique.mockResolvedValueOnce({
      isTestMode: false,
      secretKeyEncrypted: "sec_tap",
    });
    mockRefundLive.mockResolvedValueOnce({ ok: true });
    mockPrisma.appointmentBooking.update.mockResolvedValueOnce({
      id: "bk_usd_1",
      creatorId: "cr_1",
      serviceId: "svc_1",
      clientName: "Alice",
      status: "CANCELLED",
      isSandbox: false,
      amountPaid: 80,
      creatorNetAmount: 72,
      service: { currency: "USD" },
    });

    await finalizePaidBookingCancelWithRefund(
      {
        id: "bk_usd_1",
        creatorId: "cr_1",
        serviceId: "svc_1",
        clientName: "Alice",
        status: "CONFIRMED",
        isSandbox: false,
        amountPaid: 80,
        creatorNetAmount: 72,
        gatewayCode: "tap",
        paymentId: "chg_usd_1",
        service: { title: "Session", currency: "USD" },
      },
      "Client request"
    );

    expect(mockRefundLive).toHaveBeenCalledWith(
      expect.objectContaining({
        gatewayCode: "tap",
        amount: 80,
        currency: "USD",
      })
    );
  });

  it("blocks non-PAID admin invoices and forwards invoice.currency on refundAdminInvoice", async () => {
    mockPrisma.financialInvoice.findUnique.mockResolvedValueOnce({
      id: "inv_pending",
      status: "PENDING",
      amountTotal: 100,
      currency: "USD",
      gatewayCode: "tap",
      gatewayTxId: "chg_pending",
    });
    await expect(refundAdminInvoice("inv_pending", "Test", "admin_1")).rejects.toThrow("غير مدفوعة");
    expect(mockRefundLive).not.toHaveBeenCalled();

    mockPrisma.financialInvoice.findUnique.mockResolvedValueOnce({
      id: "inv_usd_paid",
      invoiceNumber: "INV-2026-0099",
      userId: "u_1",
      status: "PAID",
      amountTotal: 50,
      currency: "USD",
      gatewayCode: "tap",
      gatewayTxId: "chg_usd_2",
    });
    mockPrisma.paymentGateway.findUnique.mockResolvedValueOnce({
      isTestMode: false,
      secretKeyEncrypted: "sec_tap",
    });
    mockRefundLive.mockResolvedValueOnce({ ok: true });
    mockPrisma.financialInvoice.update.mockResolvedValueOnce({
      id: "inv_usd_paid",
      invoiceNumber: "INV-2026-0099",
      status: "REFUNDED",
    });
    mockPrisma.affiliateCommissionLog.findMany.mockResolvedValueOnce([]);

    await refundAdminInvoice("inv_usd_paid", "Refund USD", "admin_1");
    expect(mockRefundLive).toHaveBeenCalledWith(
      expect.objectContaining({
        gatewayCode: "tap",
        amount: 50,
        currency: "USD",
      })
    );
  });

  it("accepts x-tap-signature and x-tabby-signature headers in verifyGatewayWebhookAuth", () => {
    const secret = "wh_sec_test_123";
    const rawBody = JSON.stringify({ id: "evt_1", status: "CAPTURED" });
    const sig = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");

    expect(
      verifyGatewayWebhookAuth({
        gatewayCode: "tap",
        webhookSecret: secret,
        rawBody,
        payload: { id: "evt_1" },
        headers: new Headers({ "x-tap-signature": sig }),
      })
    ).toBe(true);

    expect(
      verifyGatewayWebhookAuth({
        gatewayCode: "tabby",
        webhookSecret: secret,
        rawBody,
        payload: { id: "evt_1" },
        headers: new Headers({ "x-tabby-signature": sig }),
      })
    ).toBe(true);
  });

  it("does not leak meetingUrl for EXPIRED/CANCELLED bookings in checkout/claim and scopes shared gatewayTxId to root order", async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: "cr_1" });
    mockPrisma.appointmentBooking.findFirst.mockResolvedValueOnce({
      id: "bk_exp_1",
      clientName: "Bob",
      clientEmail: "bob@example.com",
      startTime: new Date(),
      endTime: new Date(),
      status: "EXPIRED",
      amountPaid: 100,
      meetingUrl: "https://meet.jit.si/secret-room",
      service: { currency: "SAR", meetingType: "ONLINE", meetingLocation: null },
    });

    const expRes = await claimPost(
      new NextRequest("https://anlinks.dev/api/bio/ahmad/checkout/claim", {
        method: "POST",
        body: JSON.stringify({ ref: "bk_ref_1", kind: "booking", email: "bob@example.com" }),
      }),
      { params: Promise.resolve({ username: "ahmad" }) }
    );
    const expData = await expRes.json();
    expect(expData.expiredOrCancelled).toBe(true);
    expect(expData.booking?.meetingUrl).toBeUndefined();
    expect(expData.meetingUrl).toBeUndefined();

    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: "cr_1" });
    mockPrisma.digitalOrder.findFirst.mockResolvedValueOnce(null);
    await claimPost(
      new NextRequest("https://anlinks.dev/api/bio/ahmad/checkout/claim", {
        method: "POST",
        body: JSON.stringify({ ref: "ch_shared_1", kind: "order", email: "buyer@example.com" }),
      }),
      { params: Promise.resolve({ username: "ahmad" }) }
    );
    expect(mockPrisma.digitalOrder.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: expect.arrayContaining([
            expect.objectContaining({
              AND: [{ gatewayTxId: "ch_shared_1" }, { parentOrderId: null }],
            }),
          ]),
        }),
      })
    );
  });
});
