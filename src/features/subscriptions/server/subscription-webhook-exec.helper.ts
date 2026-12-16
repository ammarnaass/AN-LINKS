import { prisma } from "@/shared/db";
import { toleranceForCurrency } from "@/shared/lib/money";
import { computeSubscriptionPeriodEnd, normalizeBillingCycle } from "./subscription-checkout.helper";
import {
  processPaymentFailure,
  processPaymentSuccess,
  processSubscriptionCancellation,
} from "./webhook-lifecycle.service";
import {
  classifyWebhookEventKind,
  extractWebhookAmountCurrency,
  extractWebhookLookupRefs,
  extractWebhookResolvedPaymentId,
  finalizeGatewayCaptureSideEffects,
  resolveCapturedGatewayTxId,
} from "@/features/payments/server";

export interface SubscriptionWebhookResult {
  status: number;
  body: Record<string, unknown>;
}

function extractWebhookSubscriptionId(payload: Record<string, unknown>): string | null {
  const obj = (payload?.data as Record<string, unknown> | undefined)?.object as
    | Record<string, unknown>
    | undefined;
  if (typeof obj?.subscription === "string" && obj.subscription.trim()) {
    return obj.subscription.trim();
  }
  const eventType = typeof payload?.type === "string" ? payload.type : "";
  if (eventType.includes("subscription") && typeof obj?.id === "string" && obj.id.trim()) {
    return obj.id.trim();
  }
  const direct = payload?.subscription_id ?? payload?.subscriptionId ?? payload?.subscription;
  return typeof direct === "string" && direct.trim() ? direct.trim() : null;
}

/**
 * Execute subscription invoice lookup, event branching, amount/currency checks,
 * and subscription activation/failure/cancellation after gateway auth verification.
 */
export async function processSubscriptionWebhookEvent(params: {
  gateway: string;
  secretKeyEncrypted: string | null | undefined;
  payload: Record<string, unknown>;
}): Promise<SubscriptionWebhookResult> {
  const { gateway, secretKeyEncrypted, payload } = params;
  const refs = extractWebhookLookupRefs(gateway, payload);
  if (refs.length === 0) {
    return { status: 400, body: { success: false, error: "Missing transaction identifier (gatewayTxId)" } };
  }

  const invoice = await prisma.financialInvoice.findFirst({
    where: { OR: [{ gatewayTxId: { in: refs } }, { clientReferenceId: { in: refs } }] },
  });
  if (!invoice) {
    return { status: 404, body: { success: false, error: `Invoice not found for gatewayTxId: ${refs[0]}` } };
  }

  const gatewaySubscriptionId = extractWebhookSubscriptionId(payload);
  const subscriptionScope = {
    gatewayCode: invoice.gatewayCode,
    planId: invoice.planId,
    billingCycle: invoice.billingCycle,
    ...(gatewaySubscriptionId ? { gatewaySubscriptionId } : {}),
  };

  const kind = classifyWebhookEventKind(gateway, payload);
  if (kind === "failed") {
    await processPaymentFailure(invoice.id, invoice.userId, subscriptionScope);
    return { status: 200, body: { success: true, processed: true, event: "payment.failed" } };
  }
  if (kind === "canceled") {
    await processSubscriptionCancellation(invoice.userId, {
      immediate: Boolean(payload.immediate),
      ...subscriptionScope,
    });
    return { status: 200, body: { success: true, processed: true, event: "subscription.canceled" } };
  }
  if (kind !== "paid") {
    return { status: 200, body: { received: true, ignored: true, event: kind } };
  }
  if (invoice.status === "PAID") {
    return { status: 200, body: { received: true, idempotent: true } };
  }

  const pspOk = await finalizeGatewayCaptureSideEffects({
    gatewayCode: gateway,
    secretKeyEncrypted,
    payload,
  });
  if (!pspOk) {
    return { status: 502, body: { success: false, error: "Gateway authorization/capture failed" } };
  }

  const { amount: paidAmount, currency: paidCurrency } = extractWebhookAmountCurrency(gateway, payload);
  if (paidCurrency && invoice.currency && paidCurrency.toUpperCase() !== invoice.currency.toUpperCase()) {
    return { status: 400, body: { success: false, error: "WEBHOOK_CURRENCY_MISMATCH" } };
  }
  if (
    typeof paidAmount === "number" &&
    Number.isFinite(paidAmount) &&
    invoice.amountTotal > 0 &&
    paidAmount + toleranceForCurrency(invoice.currency) < invoice.amountTotal
  ) {
    return { status: 400, body: { success: false, error: "WEBHOOK_AMOUNT_UNDERPAID" } };
  }

  const now = new Date();
  const billingCycle = normalizeBillingCycle(String(invoice.billingCycle || payload.billingCycle || ""));
  const periodEnd = computeSubscriptionPeriodEnd(now, billingCycle);
  const resolvedPaymentId = resolveCapturedGatewayTxId({
    existingTxId: invoice.gatewayTxId,
    clientReferenceId: invoice.clientReferenceId,
    resolvedPaymentId: extractWebhookResolvedPaymentId(gateway, payload),
  });

  await processPaymentSuccess({
    invoiceId: invoice.id,
    userId: invoice.userId,
    planId: invoice.planId || "pro",
    billingCycle,
    currency: invoice.currency,
    amountTotal: invoice.amountTotal,
    commissionableAmount: Math.max(0, invoice.amountSubtotal - invoice.discountAmount),
    gatewayCode: gateway,
    now,
    periodEnd,
    couponCode: (invoice as { couponCode?: string | null }).couponCode ?? null,
    resolvedGatewayTxId: resolvedPaymentId,
    gatewaySubscriptionId,
    allowLateCouponOveruse: true,
  });

  return {
    status: 200,
    body: {
      success: true,
      processed: true,
      invoiceId: invoice.id,
      status: "PAID",
      periodEnd: periodEnd.toISOString(),
    },
  };
}
