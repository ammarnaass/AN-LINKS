import {
  fromMinorUnits,
  toMajorUnits,
  toMinorUnits,
} from "@/shared/lib/currency-units";
import { resolveLiveSecretKey, verifyGatewayWebhookSignature } from "./psp-signature.helper";

export { resolveLiveSecretKey, verifyGatewayWebhookSignature };

export interface PspCheckoutInput {
  gatewayCode: string;
  referenceId: string;
  amount: number;
  currency: string;
  title: string;
  buyerEmail: string;
  buyerName?: string;
  successUrl: string;
  cancelUrl: string;
  callbackUrl: string;
  metadata?: Record<string, string>;
  publishableKey?: string | null;
  secretKeyEncrypted?: string | null;
}

export interface PspCheckoutSessionResult {
  ok: boolean;
  providerTxId?: string;
  checkoutUrl?: string;
  error?: string;
}

export async function createLivePspCheckoutSession(
  input: PspCheckoutInput
): Promise<PspCheckoutSessionResult> {
  const secretKey = resolveLiveSecretKey(input.gatewayCode, input.secretKeyEncrypted);
  if (!secretKey) {
    return { ok: false, error: "مفاتيح بوابة الدفع الحية غير مهيأة أو غير صالحة" };
  }

  const code = input.gatewayCode.toLowerCase();

  try {
    const minorUnits = toMinorUnits(input.amount, input.currency);
    if (code === "stripe") {
      const form = new URLSearchParams({
        mode: "payment",
        "line_items[0][price_data][currency]": input.currency.toLowerCase(),
        "line_items[0][price_data][product_data][name]": input.title.slice(0, 120),
        "line_items[0][price_data][unit_amount]": String(minorUnits),
        "line_items[0][quantity]": "1",
        customer_email: input.buyerEmail,
        success_url: input.successUrl,
        cancel_url: input.cancelUrl,
        client_reference_id: input.referenceId,
      });
      Object.entries(input.metadata || {}).forEach(([k, v]) => form.set(`metadata[${k}]`, v));
      const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
        method: "POST",
        signal: AbortSignal.timeout(8000),
        headers: {
          Authorization: `Bearer ${secretKey}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: form.toString(),
      });
      const data = await res.json();
      if (!res.ok || !data.url) return { ok: false, error: data?.error?.message || "Stripe checkout failed" };
      return { ok: true, providerTxId: data.id, checkoutUrl: data.url };
    }

    if (code === "moyasar" || code === "mada" || code === "apple_pay" || code === "stc_pay") {
      const authHeader = `Basic ${Buffer.from(`${secretKey}:`).toString("base64")}`;
      const res = await fetch("https://api.moyasar.com/v1/invoices", {
        method: "POST",
        signal: AbortSignal.timeout(8000),
        headers: { Authorization: authHeader, "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: minorUnits,
          currency: input.currency.toUpperCase(),
          description: `${input.title} (${input.referenceId})`,
          callback_url: input.callbackUrl,
          success_url: input.successUrl,
          back_url: input.cancelUrl,
          metadata: { referenceId: input.referenceId, ...input.metadata },
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.url) return { ok: false, error: data?.message || "Moyasar invoice failed" };
      return { ok: true, providerTxId: data.id, checkoutUrl: data.url };
    }

    if (code === "tap") {
      const res = await fetch("https://api.tap.company/v2/charges", {
        method: "POST",
        signal: AbortSignal.timeout(8000),
        headers: { Authorization: `Bearer ${secretKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: toMajorUnits(input.amount, input.currency),
          currency: input.currency.toUpperCase(),
          description: input.title,
          reference: { order: input.referenceId },
          customer: { first_name: input.buyerName || "Customer", email: input.buyerEmail },
          source: { id: "src_all" },
          post: { url: input.callbackUrl },
          redirect: { url: input.successUrl },
          metadata: { referenceId: input.referenceId, ...input.metadata },
        }),
      });
      const data = await res.json();
      const checkoutUrl = data?.transaction?.url;
      if (!res.ok || !checkoutUrl) return { ok: false, error: data?.errors?.[0]?.description || "Tap checkout failed" };
      return { ok: true, providerTxId: data.id, checkoutUrl };
    }

    if (code === "tamara" || code === "tabby") {
      const endpoint = code === "tamara" ? "https://api.tamara.co/checkout" : "https://api.tabby.ai/api/v2/checkout";
      const payload =
        code === "tamara"
          ? {
              order_reference_id: input.referenceId,
              total_amount: { amount: toMajorUnits(input.amount, input.currency), currency: input.currency.toUpperCase() },
              description: input.title,
              consumer: { first_name: input.buyerName || "Customer", email: input.buyerEmail },
              merchant_url: { success: input.successUrl, failure: input.cancelUrl, cancel: input.cancelUrl, notification: input.callbackUrl },
            }
          : {
              payment: {
                amount: fromMinorUnits(minorUnits, input.currency),
                currency: input.currency.toUpperCase(),
                description: input.title,
                buyer: { email: input.buyerEmail, name: input.buyerName || "Customer" },
                order: { reference_id: input.referenceId },
              },
              lang: "ar",
              merchant_code: input.publishableKey || "ANLINKS",
              merchant_urls: { success: input.successUrl, cancel: input.cancelUrl, failure: input.cancelUrl },
            };
      const res = await fetch(endpoint, {
        method: "POST",
        signal: AbortSignal.timeout(8000),
        headers: { Authorization: `Bearer ${secretKey}`, "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      const checkoutUrl =
        data?.checkout_url || data?.configuration?.available_products?.installments?.[0]?.web_url;
      if (!res.ok || !checkoutUrl) return { ok: false, error: data?.message || `${code} checkout failed` };
      const providerTxId =
        code === "tabby"
          ? data?.payment?.id || data?.id
          : data?.id || data?.order_id;
      return { ok: true, providerTxId, checkoutUrl };
    }

    return { ok: false, error: `بوابة الدفع ${input.gatewayCode} غير مدعومة في الوضع الحي بعد` };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : "خطأ اتصال بمزود الدفع" };
  }
}
