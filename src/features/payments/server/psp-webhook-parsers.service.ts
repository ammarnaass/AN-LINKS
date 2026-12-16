import { fromMinorUnits } from "@/shared/lib/money";
import {
  extractWebhookResolvedPaymentId,
  MOYASAR_GATEWAYS,
  resolveCapturedGatewayTxId,
  type PspWebhookPayload,
} from "./psp-webhook-types";

export {
  MOYASAR_GATEWAYS,
  extractWebhookResolvedPaymentId,
  resolveCapturedGatewayTxId,
  type PspWebhookPayload,
};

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
      amount: typeof rawMinor === "number" && Number.isFinite(rawMinor) ? Number(fromMinorUnits(rawMinor, curr || "SAR")) : null,
      currency: curr,
    };
  }
  if (MOYASAR_GATEWAYS.has(code)) {
    const rawVal = payload.amount ?? payload.data?.amount ?? payload.payment?.amount;
    const rawMinor = typeof rawVal === "string" && rawVal.trim() !== "" ? Number(rawVal) : rawVal;
    const rawCurr = payload.currency || payload.data?.currency || payload.payment?.currency;
    const curr = typeof rawCurr === "string" ? rawCurr.toUpperCase() : null;
    return {
      amount: typeof rawMinor === "number" && Number.isFinite(rawMinor) ? Number(fromMinorUnits(rawMinor, curr || "SAR")) : null,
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
