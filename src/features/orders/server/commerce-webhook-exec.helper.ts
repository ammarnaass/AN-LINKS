import { prisma } from "@/shared/db";
import { captureStoreOrBookingPayment } from "./payment-capture.service";
import { handleRecurringSubscriptionWebhook } from "@/features/courses/server";
import {
  classifyWebhookEventKind,
  extractWebhookAmountCurrency,
  extractWebhookLookupRefs,
  extractWebhookResolvedPaymentId,
  finalizeGatewayCaptureSideEffects,
  releasePendingCheckoutOnFailure,
  type PspWebhookPayload,
} from "@/features/payments/server";

export interface CommerceWebhookResult {
  status: number;
  body: Record<string, unknown>;
}

async function tryHandleRecurringMembershipEvent(
  gateway: string,
  payload: PspWebhookPayload,
  refs: string[]
): Promise<CommerceWebhookResult | null> {
  const rawEventType = String(payload.type || payload.event_type || payload.event || "");
  if (!rawEventType.startsWith("invoice.") && !rawEventType.includes("subscription")) {
    return null;
  }

  const subId = payload.data?.object?.subscription || payload.subscription || payload.subscription_id || payload.subscriptionId;
  const customerEmail = payload.data?.object?.customer_email || payload.customer_email || payload.customerEmail || payload.email;
  const productId = payload.data?.object?.metadata?.productId || payload.data?.metadata?.productId || payload.metadata?.productId;

  const matchedPlatformInvoice =
    refs.length > 0 && typeof prisma.financialInvoice?.findFirst === "function"
      ? await prisma.financialInvoice.findFirst({
          where: { OR: [{ gatewayTxId: { in: refs } }, { clientReferenceId: { in: refs } }], status: { in: ["PENDING", "PAID"] } },
          select: { id: true },
        })
      : null;

  if (matchedPlatformInvoice || (!subId && !(customerEmail && productId))) {
    return null;
  }

  const { amount: recAmount, currency: recCurrency } = extractWebhookAmountCurrency(gateway, payload);
  const subRes = await handleRecurringSubscriptionWebhook({
    type: rawEventType,
    subscriptionId: subId,
    customerEmail,
    productId,
    customerId: payload.data?.object?.customer || payload.customer,
    gatewayCode: gateway,
    eventId: typeof payload.id === "string" ? payload.id : undefined,
    ...(typeof recAmount === "number" ? { amount: recAmount } : {}),
    ...(recCurrency ? { currency: recCurrency } : {}),
    nextBillingDate: payload.data?.object?.lines?.data?.[0]?.period?.end
      ? new Date(payload.data.object.lines.data[0].period.end * 1000)
      : undefined,
  });
  return subRes.success
    ? { status: 200, body: { success: true, recurring: true, action: subRes.action, enrollmentId: subRes.enrollmentId } }
    : null;
}

/**
 * Execute unified commerce PSP webhook capture/release after gateway signature verification.
 */
export async function executeCommerceWebhookEvent(params: {
  gateway: string;
  secretKeyEncrypted: string | null | undefined;
  payload: PspWebhookPayload;
}): Promise<CommerceWebhookResult> {
  const { gateway, secretKeyEncrypted, payload } = params;
  const refs = extractWebhookLookupRefs(gateway, payload);

  const recurringResult = await tryHandleRecurringMembershipEvent(gateway, payload, refs);
  if (recurringResult) return recurringResult;

  if (refs.length === 0) {
    return { status: 400, body: { success: false, error: "Missing transaction identifier" } };
  }

  const kind = classifyWebhookEventKind(gateway, payload);
  if (kind === "failed" || kind === "canceled") {
    await releasePendingCheckoutOnFailure(refs, kind);
    return { status: 200, body: { received: true, released: true, kind } };
  }
  if (kind !== "paid") {
    return { status: 200, body: { received: true, ignored: true, kind } };
  }

  const pspOk = await finalizeGatewayCaptureSideEffects({ gatewayCode: gateway, secretKeyEncrypted, payload });
  if (!pspOk) {
    return { status: 502, body: { success: false, error: "Gateway authorization/capture failed" } };
  }

  const { amount: paidAmount, currency: paidCurrency } = extractWebhookAmountCurrency(gateway, payload);
  const resolvedPaymentId = extractWebhookResolvedPaymentId(gateway, payload);

  let captured = null;
  try {
    for (const ref of refs) {
      captured = await captureStoreOrBookingPayment(ref, {
        paidAmount,
        paidCurrency,
        resolvedPaymentId,
        gatewayCode: gateway,
      });
      if (captured) break;
    }
  } catch (capErr) {
    if (capErr instanceof Error && (capErr.message === "WEBHOOK_CURRENCY_MISMATCH" || capErr.message === "WEBHOOK_AMOUNT_UNDERPAID")) {
      return { status: 400, body: { success: false, error: capErr.message } };
    }
    if (capErr instanceof Error && (capErr.message === "STOCK_EXHAUSTED" || capErr.message === "SLOT_NO_LONGER_AVAILABLE")) {
      return { status: 409, body: { success: false, error: capErr.message } };
    }
    throw capErr;
  }

  if (!captured) return { status: 404, body: { success: false, error: "Order or booking not found" } };
  if (("alreadyPaid" in captured && captured.alreadyPaid) || ("alreadyConfirmed" in captured && captured.alreadyConfirmed)) {
    return { status: 200, body: { received: true, idempotent: true, kind: captured.kind } };
  }
  if ("stockExhaustedRefunded" in captured) {
    return { status: 200, body: { received: true, outOfStockRefunded: Boolean(captured.stockExhaustedRefunded), kind: captured.kind } };
  }
  if ("alreadyClosed" in captured && captured.alreadyClosed) {
    if ("lateRefunded" in captured && captured.lateRefunded) return { status: 200, body: { received: true, lateRefunded: true, kind: captured.kind } };
    if ("lateRefundFailed" in captured && captured.lateRefundFailed) return { status: 200, body: { received: true, lateRefundFailed: true, kind: captured.kind } };
    return { status: 200, body: { received: true, ignored: true, kind: captured.kind } };
  }

  return { status: 200, body: { success: true, processed: true, kind: captured.kind } };
}
