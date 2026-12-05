import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import crypto from "crypto";

const { mockPrisma, mockRefundLivePsp, mockCreatePspSession } = vi.hoisted(() => ({
  mockPrisma: {
    user: { findUnique: vi.fn() },
    profile: { findUnique: vi.fn() },
    digitalProduct: { findFirst: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
    digitalOrder: {
      findUnique: vi.fn(), findFirst: vi.fn(), findMany: vi.fn(),
      count: vi.fn(), create: vi.fn(), update: vi.fn(), updateMany: vi.fn(),
    },
    paymentGateway: { findFirst: vi.fn(), findUnique: vi.fn() },
    userSubscription: { findFirst: vi.fn() },
    appointmentBooking: { findUnique: vi.fn(), findFirst: vi.fn(), update: vi.fn() },
    creatorLedgerEntry: { upsert: vi.fn() },
    $transaction: vi.fn(),
  },
  mockRefundLivePsp: vi.fn(),
  mockCreatePspSession: vi.fn(),
}));

vi.mock("@/shared/db", () => ({ prisma: mockPrisma }));
vi.mock("@/shared/lib/rate-limiter", () => ({ enforceRateLimitAsync: vi.fn().mockResolvedValue(null) }));
vi.mock("@/features/payments/services/psp-refund.service", () => ({ refundLivePspPayment: mockRefundLivePsp }));
vi.mock("@/features/payments/services/psp-adapters.service", () => ({
  createLivePspCheckoutSession: mockCreatePspSession,
  resolveLiveSecretKey: vi.fn().mockReturnValue("sk_live_test"),
}));
vi.mock("@/features/products/server/checkout-fulfillment.service", async (importActual) => {
  const actual = await importActual<typeof import("@/features/products/server/checkout-fulfillment.service")>();
  return { ...actual, runPaidOrderSideEffects: vi.fn().mockResolvedValue({ coursePortalUrl: null, bundleDeliverables: [] }) };
});
vi.mock("@/features/appointments/server/booking-notifications.service", () => ({
  enqueueBookingWebhookTx: vi.fn().mockResolvedValue(undefined),
  dispatchBookingSideEffects: vi.fn().mockResolvedValue(undefined),
}));

import { refundDigitalOrderByCreatorOrAdmin } from "@/features/orders/server/order-refund.service";
import { cancelBookingAtomic } from "@/features/appointments/server/booking-lifecycle.service";
import { updateCreatorBookingStatus } from "@/features/appointments/server/bookings.service";
import { createChildBumpOrderTx } from "@/features/products/server/order-bump.service";
import { captureDigitalOrderByGatewayTxId } from "@/features/payments/services/payment-capture.service";
import { POST as bioCheckoutPost } from "@/app/api/bio/[username]/checkout/route";

describe("Task 2: Order/Booking Refunds, Ledger Debits & Bump Settlement", () => {
  beforeEach(() => vi.clearAllMocks());

  it("rejects unauthorized refund and blocks concurrent duplicate refund", async () => {
    mockPrisma.digitalOrder.findUnique.mockResolvedValueOnce({ id: "ord_1", creatorId: "cr_1", status: "PAID", amount: 100, currency: "SAR", isSandbox: false });
    expect(await refundDigitalOrderByCreatorOrAdmin({ orderId: "ord_1", actorUserId: "other" })).toEqual({
      ok: false, refundedAmount: 0, error: "UNAUTHORIZED",
    });

    mockPrisma.digitalOrder.findUnique.mockResolvedValueOnce({ id: "ord_1", creatorId: "cr_1", status: "PAID", amount: 100, currency: "SAR", isSandbox: false });
    mockPrisma.digitalOrder.findMany.mockResolvedValueOnce([]);
    mockPrisma.digitalOrder.updateMany.mockResolvedValueOnce({ count: 0 });
    expect((await refundDigitalOrderByCreatorOrAdmin({ orderId: "ord_1", actorUserId: "cr_1" })).ok).toBe(false);
    expect(mockRefundLivePsp).not.toHaveBeenCalled();
  });

  it("refunds live parent + bump via PSP, marks REFUNDED, decrements sales, and writes DEBIT ledger", async () => {
    const parent = {
      id: "ord_p", productId: "p_1", creatorId: "cr_1", amount: 100, creatorNetAmount: 87.5, currency: "SAR",
      status: "PAID", isSandbox: false, gatewayCode: "stripe", gatewayTxId: "pi_live_1", clientReferenceId: "ref_1",
      product: { id: "p_1", title: "Course", salesCount: 3 },
    };
    const bump = {
      id: "ord_b", productId: "p_2", creatorId: "cr_1", amount: 50, creatorNetAmount: 43.75, currency: "SAR",
      status: "PAID", isSandbox: false, product: { id: "p_2", title: "Bonus", salesCount: 2 },
    };
    mockPrisma.digitalOrder.findUnique.mockResolvedValueOnce(parent);
    mockPrisma.digitalOrder.findMany.mockResolvedValueOnce([bump]);
    mockPrisma.digitalOrder.updateMany.mockResolvedValueOnce({ count: 1 });
    mockPrisma.paymentGateway.findUnique.mockResolvedValueOnce({ isTestMode: false, secretKeyEncrypted: "enc_1" });
    mockRefundLivePsp.mockResolvedValueOnce({ ok: true });
    const tx = {
      digitalOrder: { updateMany: vi.fn().mockResolvedValue({ count: 1 }), update: vi.fn() },
      digitalProduct: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
      creatorLedgerEntry: { upsert: vi.fn().mockResolvedValue({}) },
    };
    mockPrisma.$transaction.mockImplementationOnce((cb: (t: typeof tx) => unknown) => cb(tx));

    expect(await refundDigitalOrderByCreatorOrAdmin({ orderId: "ord_p", actorUserId: "cr_1", reason: "طلب العميل" })).toEqual({ ok: true, refundedAmount: 150 });
    expect(mockRefundLivePsp).toHaveBeenCalledWith({ gatewayCode: "stripe", secretKeyEncrypted: "enc_1", providerTxId: "pi_live_1", amount: 150 });
    expect(tx.creatorLedgerEntry.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { idempotencyKey: "refund:order:ord_p" },
      create: expect.objectContaining({ userId: "cr_1", type: "DEBIT", sourceType: "DIGITAL_ORDER", amount: 131.25 }),
    }));
    expect(tx.digitalProduct.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "p_1", salesCount: { gt: 0 } }, data: { salesCount: { decrement: 1 } } }));
  });

  it("reverts REFUND_PENDING back to PAID when live PSP refund fails", async () => {
    mockPrisma.digitalOrder.findUnique.mockResolvedValueOnce({
      id: "ord_fail", productId: "p_1", creatorId: "cr_1", amount: 100, creatorNetAmount: 90,
      currency: "SAR", status: "PAID", isSandbox: false, gatewayCode: "stripe", gatewayTxId: "pi_live_2",
    });
    mockPrisma.digitalOrder.findMany.mockResolvedValueOnce([]);
    mockPrisma.digitalOrder.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.paymentGateway.findUnique.mockResolvedValueOnce({ isTestMode: false, secretKeyEncrypted: "enc_1" });
    mockRefundLivePsp.mockResolvedValueOnce({ ok: false, error: "Stripe down" });

    expect(await refundDigitalOrderByCreatorOrAdmin({ orderId: "ord_fail", actorUserId: "adm", isAdmin: true })).toEqual({ ok: false, refundedAmount: 0, error: "Stripe down" });
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    expect(mockPrisma.digitalOrder.updateMany).toHaveBeenLastCalledWith({ where: { id: "ord_fail", status: "REFUND_PENDING" }, data: { status: "PAID" } });
  });

  it("refunds confirmed paid bookings on cancel, skips sandbox/free, and aborts cancel if PSP fails", async () => {
    const rawToken = "tok_manage_123";
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const paidBk = {
      id: "bk_live_1", creatorId: "cr_1", serviceId: "srv_1", clientName: "Ali", status: "CONFIRMED",
      isSandbox: false, amountPaid: 200, creatorNetAmount: 185, gatewayCode: "moyasar",
      paymentId: "pay_live_bk1", clientReferenceId: "bk_ref_1", manageTokenHash: tokenHash,
      service: { title: "1:1 Call", currency: "SAR" },
    };
    const tx = {
      $executeRawUnsafe: vi.fn().mockResolvedValue(1),
      appointmentBooking: {
        findUnique: vi.fn().mockResolvedValue(paidBk),
        findFirst: vi.fn().mockResolvedValue(paidBk),
        update: vi.fn().mockResolvedValue({ ...paidBk, status: "CANCELLED" }),
      },
      creatorLedgerEntry: { upsert: vi.fn().mockResolvedValue({}) },
    };
    mockPrisma.$transaction.mockImplementation((cb: (t: typeof tx) => unknown) => cb(tx));
    mockPrisma.paymentGateway.findUnique.mockResolvedValue({ isTestMode: false, secretKeyEncrypted: "enc_m" });
    mockRefundLivePsp.mockResolvedValueOnce({ ok: true });

    await cancelBookingAtomic("bk_live_1", rawToken, "Cancelled");
    expect(mockRefundLivePsp).toHaveBeenCalledWith(expect.objectContaining({ gatewayCode: "moyasar", providerTxId: "pay_live_bk1", amount: 200 }));
    expect(tx.creatorLedgerEntry.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { idempotencyKey: "refund:booking:bk_live_1" },
      create: expect.objectContaining({ type: "DEBIT", sourceType: "APPOINTMENT_BOOKING", amount: 185 }),
    }));

    mockRefundLivePsp.mockResolvedValueOnce({ ok: false, error: "Moyasar timeout" });
    await expect(updateCreatorBookingStatus("cr_1", "bk_live_1", "CANCELLED")).rejects.toThrow("Moyasar timeout");
    expect(tx.appointmentBooking.update).toHaveBeenCalledTimes(1);

    tx.appointmentBooking.findUnique.mockResolvedValueOnce({ ...paidBk, id: "bk_sbx", isSandbox: true });
    await cancelBookingAtomic("bk_sbx", rawToken);
    expect(mockRefundLivePsp).toHaveBeenCalledTimes(2);
  });

  it("skips sandbox bump salesCount, deducts gatewayFeePercentage, and settles totalPayableAmount cleanly", async () => {
    const tx = {
      digitalOrder: { create: vi.fn().mockImplementation(({ data }) => Promise.resolve({ id: "ord_child_1", ...data })) },
      digitalProduct: { update: vi.fn(), updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
      creatorLedgerEntry: { upsert: vi.fn().mockResolvedValue({}) },
    };
    const sbx = await createChildBumpOrderTx({
      tx: tx as never, mainProduct: { id: "p_m", creatorId: "cr_1", currency: "SAR" } as never,
      bumpProduct: { id: "p_b", creatorId: "cr_1", title: "Bump", price: 50, currency: "SAR", productType: "DIGITAL", stockLimit: 5 } as never,
      parentOrderId: "ord_p", buyerEmail: "b@t.co", bumpPrice: 50, gatewayCode: "mada", gatewayTxId: "r", clientReferenceId: "r",
      isSandbox: true, platformCommissionRate: 10, gatewayFeePercentage: 2, isPendingLive: false,
    });
    expect(tx.digitalProduct.updateMany).not.toHaveBeenCalled();
    expect(sbx.creatorNetAmount).toBe(0);

    const live = await createChildBumpOrderTx({
      tx: tx as never, mainProduct: { id: "p_m", creatorId: "cr_1", currency: "SAR" } as never,
      bumpProduct: { id: "p_b", creatorId: "cr_1", title: "Bump", price: 50, currency: "SAR", productType: "DIGITAL", stockLimit: 5 } as never,
      parentOrderId: "ord_p", buyerEmail: "b@t.co", bumpPrice: 50, gatewayCode: "moyasar", gatewayTxId: "inv_1", clientReferenceId: "r",
      isSandbox: false, platformCommissionRate: 10, gatewayFeePercentage: 2, isPendingLive: true,
    });
    expect(live.creatorNetAmount).toBe(44);

    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: "cr_1", isSuspended: false, profile: { whatsappAlertsEnabled: false } });
    mockPrisma.digitalProduct.findFirst
      .mockResolvedValueOnce({ id: "p_m", creatorId: "cr_1", title: "Main", price: 100, currency: "SAR", productType: "DIGITAL", isActive: true, isOrderBumpActive: true, orderBumpProductId: "p_b", bumpPrice: 50 })
      .mockResolvedValueOnce({ id: "p_b", creatorId: "cr_1", title: "Bump", price: 60, currency: "SAR", productType: "DIGITAL", isActive: true });
    mockPrisma.paymentGateway.findFirst.mockResolvedValueOnce({ code: "moyasar", isEnabled: true, isTestMode: false, feePercentage: 2, feeFixed: 1 });
    mockCreatePspSession.mockResolvedValueOnce({ ok: true, checkoutUrl: "https://pay.test/1", providerTxId: "inv_99" });
    mockPrisma.userSubscription.findFirst.mockResolvedValueOnce({ plan: { quotas: { storeCommissionRate: 10 } } });
    const created: Array<Record<string, unknown>> = [];
    mockPrisma.$transaction.mockImplementationOnce(async (cb: (t: unknown) => unknown) => cb({
      digitalOrder: { create: vi.fn().mockImplementation(({ data }) => { const r = { id: `o_${created.length}`, ...data }; created.push(r); return Promise.resolve(r); }) },
      digitalProduct: { update: vi.fn(), updateMany: vi.fn() },
      creatorLedgerEntry: { upsert: vi.fn() },
    }));
    const req = new NextRequest("http://localhost:3000/api/bio/ammar/checkout", { method: "POST", body: JSON.stringify({ productId: "p_m", buyerEmail: "buyer@t.co", includeOrderBump: true }) });
    expect((await bioCheckoutPost(req, { params: Promise.resolve({ username: "ammar" }) })).status).toBe(200);
    expect(created[0]).toMatchObject({ amount: 100, gatewayFeeAmount: 3, creatorNetAmount: 87 });
    expect(created[1]).toMatchObject({ amount: 50, gatewayFeeAmount: 1, creatorNetAmount: 44, isOrderBump: true });
  });

  it("completes paid parent order even when optional child bump runs out of stock before capture", async () => {
    const parent = {
      id: "ord_p_live", productId: "p_main", creatorId: "cr_1", buyerEmail: "b@t.co", amount: 100, creatorNetAmount: 87,
      currency: "SAR", status: "PENDING", gatewayCode: "stripe", gatewayTxId: "pi_main_1", isSandbox: false, createdAt: new Date(),
      product: { id: "p_main", title: "Main", productType: "DIGITAL", stockLimit: 10, bundleProductIds: [], fileUrl: "https://cdn.test/m.pdf" },
    };
    const bump = {
      id: "ord_b_oos", productId: "p_bump", creatorId: "cr_1", buyerEmail: "b@t.co", amount: 50, creatorNetAmount: 44,
      currency: "SAR", status: "PENDING", gatewayCode: "stripe", gatewayTxId: "pi_main_1", isSandbox: false,
      product: { id: "p_bump", title: "Bump", productType: "DIGITAL", stockLimit: 1, fileUrl: "https://cdn.test/b.pdf" },
    };
    mockPrisma.digitalOrder.findFirst.mockResolvedValueOnce(parent);
    mockPrisma.digitalOrder.findMany.mockResolvedValueOnce([bump]);
    mockPrisma.paymentGateway.findUnique.mockResolvedValueOnce({ isTestMode: false, secretKeyEncrypted: "enc_s" });
    mockRefundLivePsp.mockResolvedValueOnce({ ok: true });
    mockPrisma.digitalOrder.update.mockResolvedValueOnce({ ...bump, status: "REFUNDED" });
    const tx = {
      digitalOrder: { updateMany: vi.fn().mockResolvedValue({ count: 1 }), update: vi.fn().mockResolvedValue({ ...parent, status: "PAID" }), findMany: vi.fn().mockResolvedValue([bump]) },
      digitalProduct: { update: vi.fn(), updateMany: vi.fn().mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 }) },
      creatorLedgerEntry: { upsert: vi.fn().mockResolvedValue({}) },
    };
    mockPrisma.$transaction.mockImplementationOnce((cb: (t: typeof tx) => unknown) => cb(tx));

    const captured = await captureDigitalOrderByGatewayTxId("pi_main_1", { paidAmount: 150, paidCurrency: "SAR" });
    expect(captured?.alreadyPaid).toBe(false);
    expect(tx.digitalOrder.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "ord_b_oos" }, data: expect.objectContaining({ status: "REFUND_PENDING" }) }));
    expect(tx.creatorLedgerEntry.upsert).toHaveBeenCalledTimes(1);
    expect(mockRefundLivePsp).toHaveBeenCalledWith(expect.objectContaining({ gatewayCode: "stripe", providerTxId: "pi_main_1", amount: 50 }));
  });
});
