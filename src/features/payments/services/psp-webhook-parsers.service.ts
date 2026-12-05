export const MOYASAR_GATEWAYS = new Set(["moyasar", "mada", "apple_pay", "stc_pay"]);

export interface PspWebhookPayload {
  [key: string]: unknown;
  gatewayTxId?: string;
  order_id?: string;
  invoice_id?: string;
  transaction_id?: string;
  payment_intent?: string | { id?: string };
  id?: string;
  amount?: number | string;
  currency?: string;
  secret_token?: string;
  status?: string;
  type?: string;
  event_type?: string;
  event?: string;
  action?: string;
  subscription?: string;
  subscription_id?: string;
  subscriptionId?: string;
  customer_email?: string;
  customerEmail?: string;
  email?: string;
  customer?: string;
  data?: {
    invoice_id?: string;
    transaction_id?: string;
    id?: string;
    amount?: number;
    currency?: string;
    status?: string;
    metadata?: { referenceId?: string; productId?: string };
    object?: {
      id?: string;
      client_reference_id?: string;
      payment_intent?: string | { id?: string };
      payment_status?: string;
      amount_total?: number;
      amount_received?: number;
      amount?: number;
      currency?: string;
      subscription?: string;
      customer_email?: string;
      customer?: string;
      metadata?: { referenceId?: string; productId?: string };
      lines?: { data?: Array<{ period?: { end?: number } }> };
    };
  };
  order?: { reference_id?: string };
  reference?: { order?: string; gateway?: string; payment?: string };
  metadata?: { referenceId?: string; productId?: string };
  transaction?: { created?: string };
  total_amount?: { amount?: number | string; currency?: string };
  order_amount?: { amount?: number | string; currency?: string };
  payment?: { id?: string; amount?: number | string; currency?: string };
}

function readIdField(value: string | { id?: string } | undefined): string | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (value && typeof value === "object" && typeof value.id === "string" && value.id.trim()) {
    return value.id.trim();
  }
  return null;
}

/** Extracts the underlying refundable payment ID (`pi_...` / Moyasar `payment.id`) from a webhook payload. */
export function extractWebhookResolvedPaymentId(
  gatewayCode: string,
  payload: PspWebhookPayload
): string | null {
  const code = gatewayCode.toLowerCase();
  if (code === "stripe") {
    const fromPi =
      readIdField(payload.data?.object?.payment_intent) ||
      readIdField(payload.payment_intent);
    if (fromPi) return fromPi;
    const objId = payload.data?.object?.id;
    return typeof objId === "string" && objId.startsWith("pi_") ? objId.trim() : null;
  }
  if (MOYASAR_GATEWAYS.has(code)) {
    const candidates = [payload.payment?.id, payload.data?.id, payload.id];
    const match = candidates.find(
      (v): v is string =>
        typeof v === "string" &&
        v.trim().length > 0 &&
        !v.startsWith("inv_") &&
        !v.startsWith("evt_")
    );
    return match ? match.trim() : null;
  }
  return typeof payload.payment?.id === "string" && payload.payment.id.trim()
    ? payload.payment.id.trim()
    : null;
}

/** Returns `resolvedPaymentId` only when existing stored tx ID is missing or synthetic/local. */
export function resolveCapturedGatewayTxId(params: {
  existingTxId?: string | null;
  clientReferenceId?: string | null;
  resolvedPaymentId?: string | null;
}): string | null {
  const next = params.resolvedPaymentId?.trim();
  if (!next) return null;
  const current = params.existingTxId?.trim();
  if (!current) return next;
  if (params.clientReferenceId && current === params.clientReferenceId.trim()) return next;
  if (/^(tx|ord|nfc)_/i.test(current)) return next;
  return null;
}

export function extractWebhookLookupRefs(gatewayCode: string, payload: PspWebhookPayload): string[] {
  const resolvedPaymentId = extractWebhookResolvedPaymentId(gatewayCode, payload);
  const candidates = [
    payload.gatewayTxId,
    payload.order_id,
    payload.invoice_id,
    payload.data?.invoice_id,
    payload.data?.metadata?.referenceId,
    payload.data?.object?.id,
    payload.data?.object?.client_reference_id,
    payload.order?.reference_id,
    payload.reference?.order,
    payload.metadata?.referenceId,
    payload.transaction_id,
    payload.data?.transaction_id,
    payload.data?.id,
    payload.id,
    resolvedPaymentId,
  ];
  const clean = candidates.filter((v): v is string => typeof v === "string" && v.trim().length > 0);
  return Array.from(new Set(clean));
}

export function classifyWebhookEventKind(
  gatewayCode: string,
  payload: PspWebhookPayload
): "paid" | "failed" | "canceled" | "ignore" {
  const code = gatewayCode.toLowerCase();
  const rawEvent = String(
    payload.type || payload.event_type || payload.event || payload.action || payload.status || ""
  ).toLowerCase();

  if (
    rawEvent.includes("fail") ||
    rawEvent.includes("declin") ||
    rawEvent.includes("expir")
  ) return "failed";
  if (
    rawEvent.includes("cancel") ||
    rawEvent.includes("deleted") ||
    rawEvent.includes("void")
  ) return "canceled";

  // Prevent fulfilling async unpaid Stripe checkout sessions prematurely
  if (
    code === "stripe" &&
    rawEvent === "checkout.session.completed" &&
    payload.data?.object?.payment_status &&
    payload.data.object.payment_status !== "paid"
  ) {
    return "ignore";
  }

  const paidEvents = new Set([
    "payment.succeeded",
    "payment.paid",
    "payment_paid",
    "charge.succeeded",
    "invoice.paid",
    "invoice.payment_succeeded",
    "checkout.session.completed",
    "payment_intent.succeeded",
    "order.captured",
    "order_approved",
    "authorized",
    "paid",
    "approved",
    "captured",
    "succeeded",
  ]);
  if (!rawEvent) {
    const explicitStatus = String(payload.status || payload.data?.status || "").toLowerCase();
    return !explicitStatus || paidEvents.has(explicitStatus) ? "paid" : "ignore";
  }
  return paidEvents.has(rawEvent) ? "paid" : "ignore";
}

export function extractWebhookAmountCurrency(
  gatewayCode: string,
  payload: PspWebhookPayload
): { amount: number | null; currency: string | null } {
  const code = gatewayCode.toLowerCase();
  if (code === "stripe") {
    const obj = payload.data?.object || payload;
    const rawMinor = obj.amount_total ?? obj.amount_received ?? obj.amount;
    const curr = typeof obj.currency === "string" ? obj.currency.toUpperCase() : null;
    return {
      amount: typeof rawMinor === "number" && Number.isFinite(rawMinor) ? rawMinor / 100 : null,
      currency: curr,
    };
  }
  if (MOYASAR_GATEWAYS.has(code)) {
    const rawVal = payload.amount ?? payload.data?.amount ?? payload.payment?.amount;
    const rawMinor = typeof rawVal === "string" && rawVal.trim() !== "" ? Number(rawVal) : rawVal;
    const rawCurr = payload.currency || payload.data?.currency || payload.payment?.currency;
    const curr = typeof rawCurr === "string" ? rawCurr.toUpperCase() : null;
    return {
      amount: typeof rawMinor === "number" && Number.isFinite(rawMinor) ? rawMinor / 100 : null,
      currency: curr,
    };
  }
  if (code === "tamara") {
    const amt = Number(payload.total_amount?.amount ?? payload.order_amount?.amount);
    const curr = typeof (payload.total_amount?.currency || payload.currency) === "string"
      ? String(payload.total_amount?.currency || payload.currency).toUpperCase()
      : null;
    return {
      amount: Number.isFinite(amt) && amt > 0 ? amt : null,
      currency: curr,
    };
  }
  const rawAmt = Number(payload.amount ?? payload.data?.amount ?? payload.payment?.amount);
  const curr = typeof (payload.currency || payload.data?.currency || payload.payment?.currency) === "string"
    ? String(payload.currency || payload.data?.currency || payload.payment?.currency).toUpperCase()
    : null;
  return {
    amount: Number.isFinite(rawAmt) && rawAmt > 0 ? rawAmt : null,
    currency: curr,
  };
}
