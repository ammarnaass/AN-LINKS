import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/shared/db";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import {
  computeSubscriptionPeriodEnd,
  normalizeBillingCycle,
  processPaymentSuccess,
  processPaymentFailure,
  processSubscriptionCancellation,
} from "@/features/subscriptions/server";
import {
  classifyWebhookEventKind,
  extractWebhookAmountCurrency,
  extractWebhookLookupRefs,
  extractWebhookResolvedPaymentId,
  finalizeGatewayCaptureSideEffects,
  resolveCapturedGatewayTxId,
  verifyGatewayWebhookAuth,
} from "@/features/payments/services/psp-webhooks.service";

interface RouteParams {
  params: Promise<{ gateway: string }>;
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

export async function POST(req: NextRequest, { params }: RouteParams) {
  try {
    const { gateway } = await params;
    const limited = await enforceRateLimitAsync(req, `psp_subscription_webhook:${gateway}`, {
      maxAttempts: 60,
      windowMs: 60 * 1000,
    });
    if (limited) return limited;
    const rawBody = await req.text();
    let payload: Record<string, unknown> = {};
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ success: false, error: "Invalid JSON payload" }, { status: 400 });
    }

    const paymentGateway = await prisma.paymentGateway.findUnique({ where: { code: gateway } });
    if (process.env.NODE_ENV !== "test" && !paymentGateway?.webhookSecret) {
      return NextResponse.json({ success: false, error: "Gateway webhook secret not configured" }, { status: 401 });
    }

    if (paymentGateway?.webhookSecret) {
      const hasAnyAuthProof = Boolean(
        req.headers.get("stripe-signature") ||
        req.headers.get("x-signature") ||
        req.headers.get("x-webhook-secret") ||
        req.headers.get("x-moyasar-signature") ||
        req.headers.get("x-tap-signature") ||
        req.headers.get("x-tabby-signature") ||
        req.headers.get("x-webhook-signature") ||
        req.headers.get("hashstring") ||
        req.headers.get("signature") ||
        req.headers.get("authorization") ||
        req.nextUrl.searchParams.get("tamaraToken") ||
        typeof payload?.secret_token === "string"
      );
      if (!hasAnyAuthProof) {
        return NextResponse.json({ success: false, error: "Missing webhook signature or token" }, { status: 401 });
      }

      const ok = verifyGatewayWebhookAuth({
        gatewayCode: gateway,
        webhookSecret: paymentGateway.webhookSecret,
        rawBody,
        payload,
        headers: req.headers,
        queryToken: req.nextUrl.searchParams.get("tamaraToken"),
      });
      if (!ok) {
        return NextResponse.json({ success: false, error: "Invalid signature: verification failed" }, { status: 401 });
      }
    }

    const refs = extractWebhookLookupRefs(gateway, payload);
    if (refs.length === 0) {
      return NextResponse.json({ success: false, error: "Missing transaction identifier (gatewayTxId)" }, { status: 400 });
    }

    const alreadyPaid = await prisma.financialInvoice.findFirst({
      where: {
        OR: [{ gatewayTxId: { in: refs } }, { clientReferenceId: { in: refs } }],
        status: "PAID",
      },
    });
    if (alreadyPaid) {
      return NextResponse.json({ received: true, idempotent: true }, { status: 200 });
    }

    const invoice = await prisma.financialInvoice.findFirst({
      where: { OR: [{ gatewayTxId: { in: refs } }, { clientReferenceId: { in: refs } }] },
    });
    if (!invoice) {
      return NextResponse.json({ success: false, error: `Invoice not found for gatewayTxId: ${refs[0]}` }, { status: 404 });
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
      return NextResponse.json({ success: true, processed: true, event: "payment.failed" });
    }
    if (kind === "canceled") {
      await processSubscriptionCancellation(invoice.userId, {
        immediate: Boolean(payload.immediate),
        ...subscriptionScope,
      });
      return NextResponse.json({ success: true, processed: true, event: "subscription.canceled" });
    }
    if (kind !== "paid") {
      return NextResponse.json({ received: true, ignored: true, event: kind }, { status: 200 });
    }

    const pspOk = await finalizeGatewayCaptureSideEffects({
      gatewayCode: gateway,
      secretKeyEncrypted: paymentGateway?.secretKeyEncrypted,
      payload,
    });
    if (!pspOk) {
      return NextResponse.json({ success: false, error: "Gateway authorization/capture failed" }, { status: 502 });
    }

    const { amount: paidAmount, currency: paidCurrency } = extractWebhookAmountCurrency(gateway, payload);
    if (
      paidCurrency &&
      invoice.currency &&
      paidCurrency.toUpperCase() !== invoice.currency.toUpperCase()
    ) {
      return NextResponse.json({ success: false, error: "WEBHOOK_CURRENCY_MISMATCH" }, { status: 400 });
    }
    if (
      typeof paidAmount === "number" &&
      Number.isFinite(paidAmount) &&
      invoice.amountTotal > 0 &&
      paidAmount + 0.05 < invoice.amountTotal
    ) {
      return NextResponse.json({ success: false, error: "WEBHOOK_AMOUNT_UNDERPAID" }, { status: 400 });
    }

    const now = new Date();
    const billingCycle = normalizeBillingCycle(
      String(invoice.billingCycle || payload.billingCycle || "")
    );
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

    return NextResponse.json({
      success: true,
      processed: true,
      invoiceId: invoice.id,
      status: "PAID",
      periodEnd: periodEnd.toISOString(),
    });
  } catch (error) {
    console.error("Webhook handler error:", error);
    return NextResponse.json({ success: false, error: "Failed to process webhook" }, { status: 500 });
  }
}
