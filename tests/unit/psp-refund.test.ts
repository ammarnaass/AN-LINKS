import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { prisma } from "@/shared/db";
import { refundLivePspPayment } from "@/features/payments/services/psp-webhooks.service";
import { refundAdminInvoice } from "@/features/admin/server/financials/invoices.service";

vi.mock("@/shared/db", () => ({
  prisma: {
    financialInvoice: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    paymentGateway: {
      findUnique: vi.fn(),
    },
    financialAuditLog: {
      create: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

const UNSUPPORTED_MSG =
  "الاسترجاع الآلي غير مدعوم لهذه البوابة؛ نفّذ الاسترجاع يدوياً من لوحة البوابة أولاً";

describe("PSP Live Refunds & Admin Invoice Guard", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...originalEnv };
    delete process.env.STRIPE_SECRET_KEY;
    delete process.env.MOYASAR_SECRET_KEY;
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it.each(["paypal", "fawry", "unknown_psp"])(
    "returns honest unsupported error for %s instead of fake ok: true",
    async (gatewayCode) => {
      const fetchSpy = vi.spyOn(globalThis, "fetch");
      const res = await refundLivePspPayment({
        gatewayCode,
        secretKeyEncrypted: "live_secret_123",
        providerTxId: "chg_123456",
        amount: 199,
      });

      expect(res.ok).toBe(false);
      expect(res.error).toBe(UNSUPPORTED_MSG);
      expect(fetchSpy).not.toHaveBeenCalled();
    }
  );

  it("calls Tap, Tamara, and Tabby refund APIs with live keys when supported", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "re_tap_1" }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ refund_id: "re_tam_1" }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "re_tab_1" }), { status: 200 }));

    const tapRes = await refundLivePspPayment({
      gatewayCode: "tap",
      secretKeyEncrypted: "sk_live_tap",
      providerTxId: "chg_tap_1",
      amount: 100,
      currency: "SAR",
    });
    expect(tapRes.ok).toBe(true);
    expect(fetchSpy).toHaveBeenNthCalledWith(
      1,
      "https://api.tap.company/v2/refunds",
      expect.objectContaining({ method: "POST" })
    );

    const tamaraRes = await refundLivePspPayment({
      gatewayCode: "tamara",
      secretKeyEncrypted: "sk_live_tamara",
      providerTxId: "ord_tam_1",
      amount: 100,
      currency: "SAR",
    });
    expect(tamaraRes.ok).toBe(true);
    expect(fetchSpy).toHaveBeenNthCalledWith(
      2,
      "https://api.tamara.co/payments/simplified-refund/ord_tam_1",
      expect.objectContaining({ method: "POST" })
    );

    const tabbyRes = await refundLivePspPayment({
      gatewayCode: "tabby",
      secretKeyEncrypted: "sk_live_tabby",
      providerTxId: "pay_tab_1",
      amount: 100,
      currency: "SAR",
    });
    expect(tabbyRes.ok).toBe(true);
    expect(fetchSpy).toHaveBeenNthCalledWith(
      3,
      "https://api.tabby.ai/api/v2/payments/pay_tab_1/refunds",
      expect.objectContaining({ method: "POST" })
    );
  });

  it("fails explicitly for stripe/moyasar when live secret key is missing", async () => {
    const stripeRes = await refundLivePspPayment({
      gatewayCode: "stripe",
      secretKeyEncrypted: null,
      providerTxId: "pi_123",
      amount: 100,
    });
    expect(stripeRes.ok).toBe(false);
    expect(stripeRes.error).toBeTruthy();

    const moyasarRes = await refundLivePspPayment({
      gatewayCode: "moyasar",
      secretKeyEncrypted: null,
      providerTxId: "pay_123",
      amount: 100,
    });
    expect(moyasarRes.ok).toBe(false);
    expect(moyasarRes.error).toBeTruthy();
  });

  it("calls Stripe and Moyasar refund APIs when live keys are configured", async () => {
    process.env.STRIPE_SECRET_KEY = "sk_live_test_key";
    process.env.MOYASAR_SECRET_KEY = "sk_live_moyasar_key";

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "re_1" }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: "bad" }), { status: 400 }));

    const stripeOk = await refundLivePspPayment({
      gatewayCode: "stripe",
      providerTxId: "pi_999",
      amount: 50,
    });
    expect(stripeOk.ok).toBe(true);
    expect(fetchSpy).toHaveBeenNthCalledWith(
      1,
      "https://api.stripe.com/v1/refunds",
      expect.objectContaining({ method: "POST" })
    );

    const moyasarErr = await refundLivePspPayment({
      gatewayCode: "mada",
      providerTxId: "pay_999",
      amount: 50,
    });
    expect(moyasarErr.ok).toBe(false);
    expect(fetchSpy).toHaveBeenNthCalledWith(
      2,
      "https://api.moyasar.com/v1/payments/pay_999/refund",
      expect.objectContaining({ method: "POST" })
    );
  });

  it("does NOT mark invoice REFUNDED in PostgreSQL when refundLivePspPayment returns ok: false", async () => {
    vi.mocked(prisma.financialInvoice.findUnique).mockResolvedValueOnce({
      id: "inv_paypal_1",
      invoiceNumber: "INV-2026-PP",
      userId: "usr_1",
      amountTotal: 250,
      currency: "SAR",
      gatewayCode: "paypal",
      gatewayTxId: "chg_PP02A12345",
      status: "PAID",
    } as any);

    vi.mocked(prisma.paymentGateway.findUnique).mockResolvedValueOnce({
      isTestMode: false,
      secretKeyEncrypted: "paypal_live_secret",
    } as any);

    await expect(
      refundAdminInvoice("inv_paypal_1", "Customer refund", "admin_1")
    ).rejects.toThrow(UNSUPPORTED_MSG);

    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.financialInvoice.update).not.toHaveBeenCalled();
  });
});
