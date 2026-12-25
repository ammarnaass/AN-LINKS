import { MOYASAR_GATEWAYS } from "./psp-webhook-parsers.service";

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
