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
