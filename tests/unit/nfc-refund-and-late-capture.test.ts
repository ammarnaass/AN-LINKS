import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { mockPrisma, mockRefundLive, mockRequireAdmin, mockRateLimit } = vi.hoisted(() => ({
  mockPrisma: {
    nfcCardOrder: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    paymentGateway: { findUnique: vi.fn() },
    financialInvoice: { upsert: vi.fn(), updateMany: vi.fn() },
    financialAuditLog: { create: vi.fn() },
  },
  mockRefundLive: vi.fn(),
  mockRequireAdmin: vi.fn(),
  mockRateLimit: vi.fn(),
}));

vi.mock("@/shared/db", () => ({ prisma: mockPrisma }));
vi.mock("@/features/payments/services/psp-refund.service", () => ({
  refundLivePspPayment: mockRefundLive,
  resolveRefundTargetId: vi.fn(async ({ paymentTxId }) => paymentTxId),
}));
vi.mock("@/features/admin/server/admin.guard", () => ({
  requireAdminSession: mockRequireAdmin,
}));
vi.mock("@/shared/lib/rate-limiter", () => ({
  enforceRateLimitAsync: mockRateLimit,
}));

import {
  captureNfcCardOrder,
  recordNfcFinancialInvoice,
} from "@/features/payments/services/nfc-capture.helper";

describe("Plan 6 Task 1: NFC Card Refunds, Late Cancel Refunds & Real Gateway Invoices", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRateLimit.mockResolvedValue(null);
    mockPrisma.financialInvoice.upsert.mockResolvedValue({ id: "inv_1" });
    mockPrisma.financialInvoice.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.financialAuditLog.create.mockResolvedValue({ id: "aud_1" });
  });

  it("issues PSP refund and audit log when a late payment arrives for a CANCELLED NFC order", async () => {
    mockPrisma.nfcCardOrder.findFirst.mockResolvedValueOnce({
      id: "nfc_late_1",
      userId: "u1",
      status: "CANCELLED",
      isSandbox: false,
      amountTotal: 124,
      currency: "SAR",
      gatewayCode: "moyasar",
      paymentTxId: "inv_late_1",
    });
    mockPrisma.paymentGateway.findUnique.mockResolvedValueOnce({
      isTestMode: false,
      secretKeyEncrypted: "enc_secret",
    });
    mockRefundLive.mockResolvedValueOnce({ ok: true });
    mockPrisma.nfcCardOrder.updateMany.mockResolvedValueOnce({ count: 1 });

    const res = await captureNfcCardOrder("inv_late_1", {
      resolvedPaymentId: "pay_late_1",
      gatewayCode: "moyasar",
    });

    expect(mockRefundLive).toHaveBeenCalledWith(
      expect.objectContaining({
        gatewayCode: "moyasar",
        providerTxId: "pay_late_1",
        amount: 124,
        currency: "SAR",
      })
    );
    expect(mockPrisma.nfcCardOrder.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "nfc_late_1", status: "CANCELLED" },
        data: { status: "REFUNDED" },
      })
    );
    expect(mockPrisma.financialAuditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: "NFC_LATE_PAYMENT_REFUNDED" }),
      })
    );
    expect(res).toMatchObject({ kind: "NFC_ORDER", alreadyClosed: true, lateRefunded: true });
  });

  it("logs NFC_LATE_PAYMENT_REFUND_FAILED if late-cancel PSP refund fails instead of failing silently", async () => {
    mockPrisma.nfcCardOrder.findFirst.mockResolvedValueOnce({
      id: "nfc_late_fail",
      userId: "u1",
      status: "CANCELLED",
      isSandbox: false,
      amountTotal: 99,
      currency: "SAR",
      gatewayCode: "stripe",
      paymentTxId: "cs_late_fail",
    });
    mockPrisma.paymentGateway.findUnique.mockResolvedValueOnce({
      isTestMode: false,
      secretKeyEncrypted: "enc_secret",
    });
    mockRefundLive.mockResolvedValueOnce({ ok: false, error: "PSP_TIMEOUT" });

    const res = await captureNfcCardOrder("cs_late_fail", {
      resolvedPaymentId: "pi_late_fail",
      gatewayCode: "stripe",
    });

    expect(mockPrisma.nfcCardOrder.updateMany).not.toHaveBeenCalled();
    expect(mockPrisma.financialAuditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: "NFC_LATE_PAYMENT_REFUND_FAILED" }),
      })
    );
    expect(res).toMatchObject({ kind: "NFC_ORDER", alreadyClosed: true, lateRefunded: false });
  });

  it("records actual gatewayCode in recordNfcFinancialInvoice instead of hardcoded psp", async () => {
    await recordNfcFinancialInvoice(
      {
        id: "nfc_12345678",
        userId: "u1",
        amountTotal: 124,
        currency: "SAR",
        gatewayCode: "tap",
        paymentTxId: "chg_tap_1",
      },
      "chg_tap_1"
    );

    expect(mockPrisma.financialInvoice.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({ gatewayCode: "tap", currency: "SAR" }),
      })
    );
  });

  it("refunds a paid NFC order via POST /api/admin/nfc-orders/[id]/refund and rolls back if PSP fails", async () => {
    const mod = await import("@/app/api/admin/nfc-orders/[id]/refund/route");

    mockRequireAdmin.mockResolvedValueOnce({ authorized: false, response: new Response(null, { status: 403 }) });
    const denied = await mod.POST(
      new NextRequest("http://localhost/api/admin/nfc-orders/nfc_1/refund", {
        method: "POST",
        headers: { origin: "http://localhost" },
      }),
      { params: Promise.resolve({ id: "nfc_1" }) }
    );
    expect(denied.status).toBe(403);

    mockRequireAdmin.mockResolvedValue({ authorized: true, user: { id: "admin_1" } });
    mockPrisma.nfcCardOrder.findUnique.mockResolvedValueOnce({
      id: "nfc_1",
      userId: "u1",
      status: "PAID_PENDING_PRINT",
      isSandbox: false,
      amountTotal: 124,
      currency: "SAR",
      gatewayCode: "stripe",
      paymentTxId: "pi_nfc_1",
    });
    mockPrisma.paymentGateway.findUnique.mockResolvedValueOnce({
      isTestMode: false,
      secretKeyEncrypted: "enc_s",
    });
    mockPrisma.nfcCardOrder.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 1 });
    mockRefundLive.mockResolvedValueOnce({ ok: false, error: "STRIPE_ERR" });

    const failRes = await mod.POST(
      new NextRequest("http://localhost/api/admin/nfc-orders/nfc_1/refund", {
        method: "POST",
        headers: { origin: "http://localhost" },
        body: JSON.stringify({ reason: "Customer cancelled" }),
      }),
      { params: Promise.resolve({ id: "nfc_1" }) }
    );
    expect(failRes.status).toBe(502);
    expect(mockPrisma.nfcCardOrder.updateMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: { id: "nfc_1", status: "REFUND_PENDING" },
        data: { status: "PAID_PENDING_PRINT" },
      })
    );

    mockPrisma.nfcCardOrder.findUnique.mockResolvedValueOnce({
      id: "nfc_2",
      userId: "u1",
      cardId: "card_1",
      recipientName: "Omar",
      phoneNumber: "+966500000000",
      country: "SA",
      city: "Riyadh",
      streetAddress: "Olaya",
      carrier: "SMSA",
      status: "PAID_PENDING_PRINT",
      isSandbox: false,
      amountTotal: 124,
      shippingCost: 25,
      currency: "SAR",
      gatewayCode: "stripe",
      paymentTxId: "pi_nfc_2",
      paidAt: new Date(),
      createdAt: new Date(),
    });
    mockPrisma.paymentGateway.findUnique.mockResolvedValueOnce({
      isTestMode: false,
      secretKeyEncrypted: "enc_s",
    });
    mockPrisma.nfcCardOrder.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 1 });
    mockRefundLive.mockResolvedValueOnce({ ok: true });

    const okRes = await mod.POST(
      new NextRequest("http://localhost/api/admin/nfc-orders/nfc_2/refund", {
        method: "POST",
        headers: { origin: "http://localhost" },
        body: JSON.stringify({ reason: "Duplicate order" }),
      }),
      { params: Promise.resolve({ id: "nfc_2" }) }
    );
    expect(okRes.status).toBe(200);
    expect(mockPrisma.financialInvoice.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { clientReferenceId: "nfc:nfc_2", status: "PAID" },
        data: { status: "REFUNDED" },
      })
    );
  });

  it("supports REFUNDED admin status filter and blocks PATCH overrides on REFUNDED/REFUND_PENDING orders", async () => {
    const fulfillment = await import("@/features/nfc-card/server/nfc-fulfillment.service");
    mockPrisma.nfcCardOrder.findMany.mockResolvedValueOnce([]);
    mockPrisma.nfcCardOrder.count.mockResolvedValueOnce(0);

    const filtered = await fulfillment.listAdminNfcOrders("REFUNDED", 1, 20);
    expect(filtered.total).toBe(0);
    expect(mockPrisma.nfcCardOrder.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { status: "REFUNDED" } })
    );

    mockPrisma.nfcCardOrder.findUnique.mockResolvedValueOnce({
      id: "nfc_ref_1",
      status: "REFUNDED",
    });
    await expect(
      fulfillment.updateNfcOrderStatusByAdmin("nfc_ref_1", { status: "PRINTED" })
    ).rejects.toThrow("مسترد");

    mockPrisma.nfcCardOrder.findUnique.mockResolvedValueOnce({
      id: "nfc_paid_1",
      status: "PAID_PENDING_PRINT",
    });
    await expect(
      fulfillment.updateNfcOrderStatusByAdmin("nfc_paid_1", { status: "REFUNDED" })
    ).rejects.toThrow("الاسترداد");
  });
});
