import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createLivePspCheckoutSession } from "@/features/payments/server/psp-adapters.service";
import { refundLivePspPayment } from "@/features/payments/server/psp-refund.service";

const BASE_INPUT = {
  referenceId: "ref_unit_test",
  title: "Unit test product",
  buyerEmail: "buyer@example.com",
  successUrl: "https://example.com/success",
  cancelUrl: "https://example.com/cancel",
  callbackUrl: "https://example.com/webhook",
};

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("PSP minor-unit conversion", () => {
  beforeEach(() => {
    process.env.STRIPE_SECRET_KEY = "sk_test_unit";
    process.env.MOYASAR_SECRET_KEY = "sk_test_moyasar";
    process.env.TAP_SECRET_KEY = "sk_test_tap";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.STRIPE_SECRET_KEY;
    delete process.env.MOYASAR_SECRET_KEY;
    delete process.env.TAP_SECRET_KEY;
  });

  it("sends KWD to Stripe in 3-decimal minor units", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => jsonResponse({ id: "cs_1", url: "https://pay.example" }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await createLivePspCheckoutSession({
      ...BASE_INPUT,
      gatewayCode: "stripe",
      amount: 1,
      currency: "KWD",
    });

    expect(result.ok).toBe(true);
    const body = new URLSearchParams(String(fetchMock.mock.calls[0]?.[1]?.body ?? ""));
    expect(body.get("line_items[0][price_data][unit_amount]")).toBe("1000");
  });

  it("sends JPY to Stripe without multiplying by 100", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => jsonResponse({ id: "cs_2", url: "https://pay.example" }));
    vi.stubGlobal("fetch", fetchMock);

    await createLivePspCheckoutSession({
      ...BASE_INPUT,
      gatewayCode: "stripe",
      amount: 100,
      currency: "JPY",
    });

    const body = new URLSearchParams(String(fetchMock.mock.calls[0]?.[1]?.body ?? ""));
    expect(body.get("line_items[0][price_data][unit_amount]")).toBe("100");
  });

  it("sends SAR to Stripe in 2-decimal minor units", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => jsonResponse({ id: "cs_3", url: "https://pay.example" }));
    vi.stubGlobal("fetch", fetchMock);

    await createLivePspCheckoutSession({
      ...BASE_INPUT,
      gatewayCode: "stripe",
      amount: 10.5,
      currency: "SAR",
    });

    const body = new URLSearchParams(String(fetchMock.mock.calls[0]?.[1]?.body ?? ""));
    expect(body.get("line_items[0][price_data][unit_amount]")).toBe("1050");
  });

  it("sends Moyasar the KWD amount as 1000 minor units", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => jsonResponse({ id: "inv_1", url: "https://pay.example" }));
    vi.stubGlobal("fetch", fetchMock);

    await createLivePspCheckoutSession({
      ...BASE_INPUT,
      gatewayCode: "moyasar",
      amount: 1,
      currency: "KWD",
    });

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body ?? "{}"));
    expect(body.amount).toBe(1000);
    expect(body.currency).toBe("KWD");
  });

  it("sends Tap the major-unit amount with KWD precision", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => jsonResponse({ id: "ch_1", transaction: { url: "https://pay.example" } }));
    vi.stubGlobal("fetch", fetchMock);

    await createLivePspCheckoutSession({
      ...BASE_INPUT,
      gatewayCode: "tap",
      amount: 1.234,
      currency: "KWD",
    });

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body ?? "{}"));
    expect(body.amount).toBe(1.234);
  });

  it("refunds Stripe in 3-decimal minor units", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => jsonResponse({ id: "re_1", status: "succeeded" }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await refundLivePspPayment({
      gatewayCode: "stripe",
      providerTxId: "pi_123",
      amount: 1,
      currency: "KWD",
    });

    expect(result.ok).toBe(true);
    const body = String(fetchMock.mock.calls[0]?.[1]?.body ?? "");
    expect(body).toContain("amount=1000");
  });
});
