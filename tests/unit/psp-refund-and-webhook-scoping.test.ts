import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/shared/db", () => ({
  prisma: {
    paymentGateway: { findUnique: vi.fn() },
    financialInvoice: { findFirst: vi.fn(), findUnique: vi.fn(), update: vi.fn(), updateMany: vi.fn(), upsert: vi.fn() },
    financialAuditLog: { create: vi.fn() },
    subscriptionPlan: { findUnique: vi.fn() },
    userSubscription: { upsert: vi.fn() },
    user: { update: vi.fn() },
    promotionCoupon: { updateMany: vi.fn() },
    courseEnrollment: { findFirst: vi.fn(), update: vi.fn() },
    digitalOrder: { findFirst: vi.fn(), findMany: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
    digitalProduct: { update: vi.fn() },
    appointmentBooking: { findFirst: vi.fn() },
    nfcCardOrder: { findFirst: vi.fn(), findUnique: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
    $transaction: vi.fn(),
  },
}));

import { prisma } from "@/shared/db";
import { refundLivePspPayment, resolveRefundTargetId } from "@/features/payments/services/psp-refund.service";
import {
  extractWebhookAmountCurrency,
  extractWebhookLookupRefs,
  extractWebhookResolvedPaymentId,
} from "@/features/payments/services/psp-webhook-parsers.service";
import { handleRecurringSubscriptionWebhook } from "@/features/courses/server/recurring-webhook.service";
import { captureDigitalOrderByGatewayTxId } from "@/features/payments/services/payment-capture.service";
import { refundAdminInvoice } from "@/features/admin/server/financials/invoices.service";
import * as paymentsWebhookRoute from "@/app/api/payments/webhook/[gateway]/route";
import * as subWebhookRoute from "@/app/api/subscriptions/webhooks/[gateway]/route";

describe("PSP Refund ID Resolution, Minor-Unit Scaling & Recurring Webhook Scoping", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...originalEnv, STRIPE_SECRET_KEY: "sk_live_test", MOYASAR_SECRET_KEY: "sk_live_moyasar" };
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it("resolves Stripe cs_ payment_intent (string or object) before calling /v1/refunds and fails if missing", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "cs_test_123", payment_intent: "pi_resolved_1" }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "re_1" }), { status: 200 }));

    const res = await refundLivePspPayment({ gatewayCode: "stripe", providerTxId: "cs_test_123", amount: 50 });
    expect(res.ok).toBe(true);
    expect(fetchSpy).toHaveBeenNthCalledWith(1, "https://api.stripe.com/v1/checkout/sessions/cs_test_123", expect.objectContaining({ method: "GET" }));
    expect(fetchSpy).toHaveBeenNthCalledWith(2, "https://api.stripe.com/v1/refunds", expect.objectContaining({ method: "POST", body: expect.stringContaining("payment_intent=pi_resolved_1") }));

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response(JSON.stringify({ id: "cs_live_9", payment_intent: { id: "pi_obj_9" } }), { status: 200 }));
    await expect(resolveRefundTargetId("stripe", "cs_live_9", "sk_live_test")).resolves.toBe("pi_obj_9");

    const missingSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response(JSON.stringify({ id: "cs_test_missing", payment_intent: null }), { status: 200 }));
    expect((await refundLivePspPayment({ gatewayCode: "stripe", providerTxId: "cs_test_missing", amount: 25 })).ok).toBe(false);
    expect(missingSpy).toHaveBeenCalledTimes(1);
  });

  it("resolves Moyasar inv_ paid payment.id across brands before calling /v1/payments/{id}/refund", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "inv_123", payments: [{ id: "pay_failed_1", status: "failed" }, { id: "pay_paid_2", status: "paid" }] }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "pay_paid_2", status: "refunded" }), { status: 200 }));

    const res = await refundLivePspPayment({ gatewayCode: "mada", providerTxId: "inv_123", amount: 75 });
    expect(res.ok).toBe(true);
    expect(fetchSpy).toHaveBeenNthCalledWith(1, "https://api.moyasar.com/v1/invoices/inv_123", expect.objectContaining({ method: "GET" }));
    expect(fetchSpy).toHaveBeenNthCalledWith(2, "https://api.moyasar.com/v1/payments/pay_paid_2/refund", expect.objectContaining({ method: "POST" }));

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response(JSON.stringify({ id: "inv_unpaid", payments: [{ id: "pay_init", status: "initiated" }] }), { status: 200 }));
    expect((await refundLivePspPayment({ gatewayCode: "moyasar", providerTxId: "inv_unpaid", amount: 75 })).ok).toBe(false);
  });

  it("scales minor units /100 for all Moyasar brands and extracts top-level invoice_id and resolvedPaymentId", () => {
    for (const gw of ["moyasar", "mada", "apple_pay", "stc_pay"]) {
      expect(extractWebhookAmountCurrency(gw, { amount: 19900, currency: "sar" })).toEqual({ amount: 199, currency: "SAR" });
    }
    const refs = extractWebhookLookupRefs("mada", { id: "pay_abc", invoice_id: "inv_top_1", data: { invoice_id: "inv_nested_2" } });
    expect(refs).toContain("inv_top_1");
    expect(refs).toContain("inv_nested_2");
    expect(extractWebhookResolvedPaymentId("mada", { id: "pay_abc", invoice_id: "inv_top_1" })).toBe("pay_abc");
    expect(extractWebhookResolvedPaymentId("mada", { id: "inv_only" })).toBeNull();
    expect(extractWebhookResolvedPaymentId("stripe", { type: "checkout.session.completed", data: { object: { id: "cs_1", payment_intent: "pi_1" } } })).toBe("pi_1");
  });

  it("rejects recurring webhooks lacking subscriptionId match or explicit productId", async () => {
    const mockDb = { courseEnrollment: { findFirst: vi.fn(), update: vi.fn() } };
    expect((await handleRecurringSubscriptionWebhook({ type: "invoice.paid", customerEmail: "buyer@example.com" }, mockDb as any)).success).toBe(false);
    expect(mockDb.courseEnrollment.findFirst).not.toHaveBeenCalled();

    mockDb.courseEnrollment.findFirst.mockResolvedValueOnce(null);
    expect((await handleRecurringSubscriptionWebhook({ type: "invoice.paid", subscriptionId: "sub_platform_1", customerEmail: "buyer@example.com" }, mockDb as any)).success).toBe(false);
    expect(mockDb.courseEnrollment.findFirst).toHaveBeenCalledWith({ where: { providerSubscriptionId: "sub_platform_1" } });

    mockDb.courseEnrollment.findFirst.mockResolvedValueOnce({ id: "enr_scoped_1" });
    mockDb.courseEnrollment.update.mockResolvedValueOnce({ id: "enr_scoped_1", status: "ACTIVE" });
    expect((await handleRecurringSubscriptionWebhook({ type: "invoice.paid", customerEmail: "buyer@example.com", productId: "prod_course_1" }, mockDb as any)).success).toBe(true);
    expect(mockDb.courseEnrollment.findFirst).toHaveBeenLastCalledWith({ where: { buyerEmail: "buyer@example.com", productId: "prod_course_1" } });
  });

  it("does not hijack platform FinancialInvoice webhooks in /api/payments/webhook/[gateway]", async () => {
    vi.mocked(prisma.paymentGateway.findUnique).mockResolvedValue({ code: "stripe", webhookSecret: null } as any);
    vi.mocked(prisma.financialInvoice.findFirst).mockResolvedValueOnce({ id: "fin_inv_1", status: "PAID" } as any);
    vi.mocked(prisma.digitalOrder.findFirst).mockResolvedValueOnce(null);
    vi.mocked(prisma.appointmentBooking.findFirst).mockResolvedValueOnce(null);
    vi.mocked(prisma.nfcCardOrder.findFirst).mockResolvedValueOnce(null);

    const req = new NextRequest("http://localhost:3000/api/payments/webhook/stripe", {
      method: "POST",
      body: JSON.stringify({ type: "invoice.paid", data: { object: { id: "in_1", subscription: "sub_plat_1", customer_email: "u@example.com" } } }),
    });
    const res = await paymentsWebhookRoute.POST(req, { params: Promise.resolve({ gateway: "stripe" }) });
    expect(res.status).toBe(404);
    expect(prisma.courseEnrollment.findFirst).not.toHaveBeenCalled();
  });

  it("preserves cs_/inv_ IDs on capture and handles duplicate retries idempotently across DigitalOrder, FinancialInvoice & NfcCardOrder", async () => {
    const baseOrder = { id: "ord_1", productId: "p1", creatorId: "c1", buyerEmail: "b@e.com", amount: 50, currency: "SAR", status: "PENDING", isSandbox: true, creatorNetAmount: 50, clientReferenceId: "ord_ref_1", gatewayTxId: "cs_test_9", createdAt: new Date(), product: { id: "p1", title: "T", productType: "DIGITAL", fileUrl: "https://x.test/f.pdf" } };
    vi.mocked(prisma.digitalOrder.findFirst).mockResolvedValueOnce(baseOrder as any);
    const txUpdate = vi.fn().mockResolvedValue({ ...baseOrder, status: "PAID" });
    vi.mocked(prisma.$transaction).mockImplementationOnce(async (cb: any) => cb({ digitalOrder: { update: txUpdate }, digitalProduct: { update: vi.fn() } }));
    await captureDigitalOrderByGatewayTxId("cs_test_9", { paidAmount: 50, paidCurrency: "SAR", resolvedPaymentId: "pi_captured_9" });
    expect(txUpdate.mock.calls[0][0].data.gatewayTxId).toBeUndefined();

    // Duplicate DigitalOrder webhook with only cs_test_9 returns 200 idempotent
    vi.mocked(prisma.paymentGateway.findUnique).mockResolvedValue({ code: "stripe", webhookSecret: null } as any);
    vi.mocked(prisma.digitalOrder.findFirst).mockResolvedValueOnce({ ...baseOrder, status: "PAID" } as any);
    const dupOrderRes = await paymentsWebhookRoute.POST(new NextRequest("http://localhost:3000/api/payments/webhook/stripe", { method: "POST", body: JSON.stringify({ type: "checkout.session.completed", data: { object: { id: "cs_test_9", payment_status: "paid" } } }) }), { params: Promise.resolve({ gateway: "stripe" }) });
    expect(dupOrderRes.status).toBe(200);
    expect(await dupOrderRes.json()).toMatchObject({ received: true, idempotent: true, kind: "DIGITAL_ORDER" });

    // FinancialInvoice preserves inv_sub_9 and handles duplicate retry idempotently
    vi.mocked(prisma.financialInvoice.findFirst).mockResolvedValueOnce({
      id: "fin_1", userId: "u1", planId: "plan_1", billingCycle: "MONTHLY", currency: "SAR", amountSubtotal: 50, discountAmount: 0, amountTotal: 50, gatewayTxId: "inv_sub_9", clientReferenceId: "tx_mada_1", status: "PENDING",
    } as any);
    vi.mocked(prisma.subscriptionPlan.findUnique).mockResolvedValue({ id: "plan_1", slug: "pro" } as any);
    vi.mocked(prisma.$transaction).mockImplementationOnce(async (cb: any) => cb(prisma));
    vi.mocked(prisma.financialInvoice.updateMany).mockResolvedValueOnce({ count: 1 } as any);
    const subFirstRes = await subWebhookRoute.POST(new NextRequest("http://localhost:3000/api/subscriptions/webhooks/mada", { method: "POST", body: JSON.stringify({ id: "pay_9", invoice_id: "inv_sub_9", status: "paid", amount: 5000, currency: "SAR" }) }), { params: Promise.resolve({ gateway: "mada" }) });
    expect(subFirstRes.status).toBe(200);
    expect(vi.mocked(prisma.financialInvoice.updateMany).mock.calls[0][0].data).not.toHaveProperty("gatewayTxId");

    vi.mocked(prisma.financialInvoice.findFirst).mockResolvedValueOnce({ id: "fin_1", gatewayTxId: "inv_sub_9", status: "PAID" } as any);
    const subDupRes = await subWebhookRoute.POST(new NextRequest("http://localhost:3000/api/subscriptions/webhooks/mada", { method: "POST", body: JSON.stringify({ invoice_id: "inv_sub_9", status: "paid" }) }), { params: Promise.resolve({ gateway: "mada" }) });
    expect(subDupRes.status).toBe(200);
    expect(await subDupRes.json()).toMatchObject({ received: true, idempotent: true });

    // NfcCardOrder preserves cs_nfc_1 and duplicate retry on PAID_PENDING_PRINT returns 200 idempotent
    const nfcOrder = { id: "nfc_1", userId: "u1", amountTotal: 99, currency: "SAR", paymentTxId: "cs_nfc_1", status: "PENDING_PAYMENT" };
    vi.mocked(prisma.digitalOrder.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.appointmentBooking.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.nfcCardOrder.findFirst).mockResolvedValueOnce(nfcOrder as any);
    vi.mocked(prisma.nfcCardOrder.updateMany).mockResolvedValueOnce({ count: 1 } as any);
    vi.mocked(prisma.nfcCardOrder.findUnique).mockResolvedValueOnce({ ...nfcOrder, status: "PAID_PENDING_PRINT" } as any);
    const nfcFirstRes = await paymentsWebhookRoute.POST(new NextRequest("http://localhost:3000/api/payments/webhook/stripe", { method: "POST", body: JSON.stringify({ type: "checkout.session.completed", data: { object: { id: "cs_nfc_1", payment_intent: "pi_nfc_1", payment_status: "paid", amount_total: 9900, currency: "sar" } } }) }), { params: Promise.resolve({ gateway: "stripe" }) });
    expect(nfcFirstRes.status).toBe(200);
    expect(vi.mocked(prisma.nfcCardOrder.updateMany).mock.calls[0][0].data).not.toHaveProperty("paymentTxId");

    vi.mocked(prisma.nfcCardOrder.findFirst).mockResolvedValueOnce({ ...nfcOrder, status: "PAID_PENDING_PRINT" } as any);
    const nfcDupRes = await paymentsWebhookRoute.POST(new NextRequest("http://localhost:3000/api/payments/webhook/stripe", { method: "POST", body: JSON.stringify({ type: "checkout.session.completed", data: { object: { id: "cs_nfc_1", payment_status: "paid" } } }) }), { params: Promise.resolve({ gateway: "stripe" }) });
    expect(nfcDupRes.status).toBe(200);
    expect(await nfcDupRes.json()).toMatchObject({ received: true, idempotent: true, kind: "NFC_ORDER" });
  });

  it("refundAdminInvoice skips synthetic tx_sub_/tx_sandbox_ IDs and calls live PSP for cs_/inv_ IDs", async () => {
    vi.mocked(prisma.financialInvoice.updateMany).mockResolvedValue({ count: 1 } as any);
    vi.mocked(prisma.financialInvoice.findUnique).mockResolvedValueOnce({ id: "inv_sbx", invoiceNumber: "INV-SBX", userId: "u1", amountTotal: 99, currency: "SAR", gatewayCode: "stripe", gatewayTxId: "tx_sandbox_123", status: "PAID" } as any);
    vi.mocked(prisma.$transaction).mockImplementationOnce(async (cb: any) => cb({ financialInvoice: { updateMany: vi.fn().mockResolvedValue({ count: 1 }), update: vi.fn().mockResolvedValue({ id: "inv_sbx", status: "REFUNDED", amountTotal: 99 }) } }));
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect((await refundAdminInvoice("inv_sbx", "test", "admin_1")).success).toBe(true);
    expect(fetchSpy).not.toHaveBeenCalled();

    vi.mocked(prisma.financialInvoice.findUnique).mockResolvedValueOnce({ id: "inv_live", invoiceNumber: "INV-LIVE", userId: "u1", amountTotal: 150, currency: "SAR", gatewayCode: "stripe", gatewayTxId: "cs_live_abc", status: "PAID" } as any);
    vi.mocked(prisma.paymentGateway.findUnique).mockResolvedValueOnce({ isTestMode: false, secretKeyEncrypted: null } as any);
    fetchSpy
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "cs_live_abc", payment_intent: "pi_live_abc" }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "re_live_1" }), { status: 200 }));
    vi.mocked(prisma.$transaction).mockImplementationOnce(async (cb: any) => cb({ financialInvoice: { updateMany: vi.fn().mockResolvedValue({ count: 1 }), update: vi.fn().mockResolvedValue({ id: "inv_live", status: "REFUNDED", amountTotal: 150 }) } }));
    expect((await refundAdminInvoice("inv_live", "customer request", "admin_1")).success).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });
});
