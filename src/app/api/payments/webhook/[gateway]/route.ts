import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/shared/db";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { captureStoreOrBookingPayment } from "@/features/payments/services/payment-capture.service";
import { handleRecurringSubscriptionWebhook } from "@/features/courses/server/recurring-webhook.service";
import {
  classifyWebhookEventKind,
  extractWebhookAmountCurrency,
  extractWebhookLookupRefs,
  extractWebhookResolvedPaymentId,
  finalizeGatewayCaptureSideEffects,
  releasePendingCheckoutOnFailure,
  verifyGatewayWebhookAuth,
  type PspWebhookPayload,
} from "@/features/payments/services/psp-webhooks.service";

interface RouteParams {
  params: Promise<{ gateway: string }>;
}

export async function POST(req: NextRequest, { params }: RouteParams) {
  try {
    const { gateway } = await params;
    const limited = await enforceRateLimitAsync(req, `psp_payment_webhook:${gateway}`, {
      maxAttempts: 60,
      windowMs: 60 * 1000,
    });
    if (limited) return limited;
    const rawBody = await req.text();
    let payload: PspWebhookPayload = {};
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ success: false, error: "Invalid JSON payload" }, { status: 400 });
    }

    const pg = await prisma.paymentGateway.findUnique({ where: { code: gateway } });
    if (process.env.NODE_ENV !== "test" && !pg?.webhookSecret) {
      return NextResponse.json({ success: false, error: "Gateway webhook secret not configured" }, { status: 401 });
    }

    if (pg?.webhookSecret) {
      const ok = verifyGatewayWebhookAuth({
        gatewayCode: gateway,
        webhookSecret: pg.webhookSecret,
        rawBody,
        payload,
        headers: req.headers,
        queryToken: req.nextUrl.searchParams.get("tamaraToken"),
      });
      if (!ok) {
        return NextResponse.json({ success: false, error: "Invalid webhook signature" }, { status: 401 });
      }
    }

    const refs = extractWebhookLookupRefs(gateway, payload);

    // Process recurring course membership subscription webhooks (skip platform FinancialInvoice targets)
    const rawEventType = String(payload.type || payload.event_type || payload.event || "");
    if (rawEventType.startsWith("invoice.") || rawEventType.includes("subscription")) {
      const subId = payload.data?.object?.subscription || payload.subscription || payload.subscription_id || payload.subscriptionId;
      const customerEmail = payload.data?.object?.customer_email || payload.customer_email || payload.customerEmail || payload.email;
      const productId =
        payload.data?.object?.metadata?.productId ||
        payload.data?.metadata?.productId ||
        payload.metadata?.productId;

      const matchedPlatformInvoice =
        refs.length > 0 && typeof prisma.financialInvoice?.findFirst === "function"
          ? await prisma.financialInvoice.findFirst({
              where: {
                OR: [{ gatewayTxId: { in: refs } }, { clientReferenceId: { in: refs } }],
                status: { in: ["PENDING", "PAID"] },
              },
              select: { id: true },
            })
          : null;

      if (!matchedPlatformInvoice && (subId || (customerEmail && productId))) {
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
        if (subRes.success) {
          return NextResponse.json({ success: true, recurring: true, action: subRes.action, enrollmentId: subRes.enrollmentId });
        }
      }
    }

    if (refs.length === 0) {
      return NextResponse.json({ success: false, error: "Missing transaction identifier" }, { status: 400 });
    }

    const kind = classifyWebhookEventKind(gateway, payload);
    if (kind === "failed" || kind === "canceled") {
      await releasePendingCheckoutOnFailure(refs, kind);
      return NextResponse.json({ received: true, released: true, kind }, { status: 200 });
    }
    if (kind !== "paid") {
      return NextResponse.json({ received: true, ignored: true, kind }, { status: 200 });
    }

    const pspOk = await finalizeGatewayCaptureSideEffects({
      gatewayCode: gateway,
      secretKeyEncrypted: pg?.secretKeyEncrypted,
      payload,
    });
    if (!pspOk) {
      return NextResponse.json({ success: false, error: "Gateway authorization/capture failed" }, { status: 502 });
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
        return NextResponse.json({ success: false, error: capErr.message }, { status: 400 });
      }
      if (
        capErr instanceof Error &&
        (capErr.message === "STOCK_EXHAUSTED" || capErr.message === "SLOT_NO_LONGER_AVAILABLE")
      ) {
        return NextResponse.json({ success: false, error: capErr.message }, { status: 409 });
      }
      throw capErr;
    }

    if (!captured) {
      return NextResponse.json({ success: false, error: "Order or booking not found" }, { status: 404 });
    }
    if (
      ("alreadyPaid" in captured && captured.alreadyPaid) ||
      ("alreadyConfirmed" in captured && captured.alreadyConfirmed)
    ) {
      return NextResponse.json({ received: true, idempotent: true, kind: captured.kind }, { status: 200 });
    }
    if ("stockExhaustedRefunded" in captured) {
      return NextResponse.json(
        {
          received: true,
          outOfStockRefunded: Boolean(captured.stockExhaustedRefunded),
          kind: captured.kind,
        },
        { status: 200 }
      );
    }
    if ("alreadyClosed" in captured && captured.alreadyClosed) {
      if ("lateRefunded" in captured && captured.lateRefunded) {
        return NextResponse.json({ received: true, lateRefunded: true, kind: captured.kind }, { status: 200 });
      }
      if ("lateRefundFailed" in captured && captured.lateRefundFailed) {
        return NextResponse.json({ received: true, lateRefundFailed: true, kind: captured.kind }, { status: 200 });
      }
      return NextResponse.json({ received: true, ignored: true, kind: captured.kind }, { status: 200 });
    }

    return NextResponse.json({ success: true, processed: true, kind: captured.kind });
  } catch (error) {
    console.error("Unified commerce webhook error:", error);
    return NextResponse.json({ success: false, error: "Failed to process payment webhook" }, { status: 500 });
  }
}
