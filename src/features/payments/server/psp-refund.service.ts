import { resolveLiveSecretKey } from "./psp-adapters.service";
import { MOYASAR_GATEWAYS } from "./psp-webhook-parsers.service";
import {
  fromMinorUnits,
  toMajorUnits,
  toMinorUnits,
} from "@/shared/lib/currency-units";

const UNSUPPORTED_REFUND_ERROR =
  "الاسترجاع الآلي غير مدعوم لهذه البوابة؛ نفّذ الاسترجاع يدوياً من لوحة البوابة أولاً";

async function resolveStripePaymentIntentId(sessionId: string, secretKey: string): Promise<string> {
  const res = await fetch(
    `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
    {
      method: "GET",
      signal: AbortSignal.timeout(6000),
      headers: { Authorization: `Bearer ${secretKey}` },
    }
  );
  if (!res.ok) {
    throw new Error(`Stripe checkout session lookup failed (HTTP ${res.status})`);
  }
  const data = await res.json();
  const pi =
    typeof data?.payment_intent === "string"
      ? data.payment_intent.trim()
      : typeof data?.payment_intent?.id === "string"
        ? data.payment_intent.id.trim()
        : "";
  if (!pi) {
    throw new Error("Stripe checkout session has no payment_intent to refund");
  }
  return pi;
}

async function resolveMoyasarPaymentId(invoiceId: string, secretKey: string): Promise<string> {
  const auth = `Basic ${Buffer.from(`${secretKey}:`).toString("base64")}`;
  const res = await fetch(
    `https://api.moyasar.com/v1/invoices/${encodeURIComponent(invoiceId)}`,
    {
      method: "GET",
      signal: AbortSignal.timeout(6000),
      headers: { Authorization: auth },
    }
  );
  if (!res.ok) {
    throw new Error(`Moyasar invoice lookup failed (HTTP ${res.status})`);
  }
  const data = await res.json();
  const payments: Array<{ id?: unknown; status?: unknown }> = Array.isArray(data?.payments)
    ? data.payments
    : data?.payment
      ? [data.payment]
      : [];
  const paid = payments.find(
    (p) =>
      typeof p?.id === "string" &&
      p.id.trim().length > 0 &&
      (typeof p?.status === "string"
        ? p.status.toLowerCase() === "paid"
        : String(data?.status || "").toLowerCase() === "paid")
  );
  if (!paid || typeof paid.id !== "string") {
    throw new Error("Moyasar invoice has no paid payment to refund");
  }
  return paid.id.trim();
}

/** Resolves a checkout session or invoice ID (`cs_...` / `inv_...`) to its refundable payment ID. */
export async function resolveRefundTargetId(
  gatewayCode: string,
  providerTxId: string,
  secretKey: string
): Promise<string> {
  const code = gatewayCode.toLowerCase();
  const id = providerTxId.trim();
  if (code === "stripe" && id.startsWith("cs_")) {
    return resolveStripePaymentIntentId(id, secretKey);
  }
  if (MOYASAR_GATEWAYS.has(code) && id.startsWith("inv_")) {
    return resolveMoyasarPaymentId(id, secretKey);
  }
  return id;
}

export async function refundLivePspPayment(params: {
  gatewayCode: string;
  secretKeyEncrypted?: string | null;
  providerTxId: string;
  amount: number;
  currency?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const code = params.gatewayCode.toLowerCase();
  const isStripe = code === "stripe";
  const isMoyasar = MOYASAR_GATEWAYS.has(code);
  const isTap = code === "tap";
  const isTamara = code === "tamara";
  const isTabby = code === "tabby";

  if (!isStripe && !isMoyasar && !isTap && !isTamara && !isTabby) {
    return { ok: false, error: UNSUPPORTED_REFUND_ERROR };
  }

  const key = resolveLiveSecretKey(params.gatewayCode, params.secretKeyEncrypted);
  if (!key) {
    return { ok: false, error: "مفاتيح بوابة الدفع الحية غير مهيأة لتنفيذ الاسترجاع" };
  }

  const currency = (params.currency || "SAR").toUpperCase();
  try {
    const minor = toMinorUnits(params.amount, currency);
    const targetId = await resolveRefundTargetId(code, params.providerTxId, key);

    if (isStripe) {
      const body = new URLSearchParams({
        payment_intent: targetId,
        amount: String(minor),
      });
      const res = await fetch("https://api.stripe.com/v1/refunds", {
        method: "POST",
        signal: AbortSignal.timeout(6000),
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: body.toString(),
      });
      return res.ok
        ? { ok: true }
        : { ok: false, error: `Stripe refund failed (HTTP ${res.status})` };
    }

    if (isTap) {
      const res = await fetch("https://api.tap.company/v2/refunds", {
        method: "POST",
        signal: AbortSignal.timeout(6000),
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          charge_id: targetId,
          amount: toMajorUnits(params.amount, currency),
          currency,
          reason: "requested_by_customer",
        }),
      });
      return res.ok ? { ok: true } : { ok: false, error: `Tap refund failed (HTTP ${res.status})` };
    }

    if (isTamara) {
      const res = await fetch(
        `https://api.tamara.co/payments/simplified-refund/${encodeURIComponent(targetId)}`,
        {
          method: "POST",
          signal: AbortSignal.timeout(6000),
          headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            total_amount: { amount: toMajorUnits(params.amount, currency), currency },
            comment: "Customer refund",
          }),
        }
      );
      return res.ok ? { ok: true } : { ok: false, error: `Tamara refund failed (HTTP ${res.status})` };
    }

    if (isTabby) {
      const res = await fetch(
        `https://api.tabby.ai/api/v2/payments/${encodeURIComponent(targetId)}/refunds`,
        {
          method: "POST",
          signal: AbortSignal.timeout(6000),
          headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
          body: JSON.stringify({ amount: fromMinorUnits(minor, currency) }),
        }
      );
      return res.ok ? { ok: true } : { ok: false, error: `Tabby refund failed (HTTP ${res.status})` };
    }

    const auth = `Basic ${Buffer.from(`${key}:`).toString("base64")}`;
    const res = await fetch(
      `https://api.moyasar.com/v1/payments/${encodeURIComponent(targetId)}/refund`,
      {
        method: "POST",
        signal: AbortSignal.timeout(6000),
        headers: { Authorization: auth, "Content-Type": "application/json" },
        body: JSON.stringify({ amount: minor }),
      }
    );
    return res.ok
      ? { ok: true }
      : { ok: false, error: `Moyasar refund failed (HTTP ${res.status})` };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Refund failed" };
  }
}
