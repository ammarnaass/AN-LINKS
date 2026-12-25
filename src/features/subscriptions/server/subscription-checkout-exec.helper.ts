import { prisma } from "@/shared/db";
import { createLivePspCheckoutSession } from "@/features/payments/server";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import { processPaymentSuccess } from "./webhook-lifecycle.service";
import {
  computeSubscriptionPeriodEnd,
  resolveSubscriptionSandboxDecision,
} from "./subscription-checkout.helper";
import {
  prepareSubscriptionCheckoutContext,
  type SubscriptionCheckoutBody,
} from "./subscription-checkout-prepare.helper";

export type { SubscriptionCheckoutBody };

/** Validates plan/gateway/coupon, creates FinancialInvoice, and launches live PSP or sandbox activation. */
export async function executeSubscriptionCheckout(params: {
  userId: string;
  userEmail?: string | null;
  reqOrigin: string;
  reqLocale: Locale;
  body: SubscriptionCheckoutBody;
}) {
  const { userId, userEmail, reqOrigin, reqLocale, body } = params;
  const ctx = await prepareSubscriptionCheckoutContext({ userId, reqLocale, body });
  if (!ctx.ok) {
    return { status: ctx.status, payload: ctx.payload };
  }

  const {
    copy,
    cycle,
    plan,
    gateway,
    catalog,
    currency,
    usdToTarget,
    now,
    amountSubtotal,
    discountAmount,
    validCouponCode,
    localizedPlanName,
    netSubtotal,
    vat,
    amountTotal,
    baseAmountSnapshot,
    invoiceNumber,
    clientReferenceId,
  } = ctx;

  let gatewayTxId = clientReferenceId;
  let liveCheckoutUrl: string | undefined;

  if (gateway.isTestMode === false && amountTotal > 0) {
    const baseUrl = (process.env.NEXTAUTH_URL || reqOrigin || "").replace(/\/$/, "");
    const psp = await createLivePspCheckoutSession({
      gatewayCode: gateway.code,
      referenceId: clientReferenceId,
      amount: amountTotal,
      currency,
      title: copy.subPrefix(localizedPlanName),
      buyerEmail: userEmail || `${userId}@anlinks.local`,
      successUrl: `${baseUrl}/dashboard/settings?tab=subscription&ref=${encodeURIComponent(clientReferenceId)}`,
      cancelUrl: `${baseUrl}/pricing?cancelled=1`,
      callbackUrl: `${baseUrl}/api/subscriptions/webhooks/${encodeURIComponent(gateway.code)}`,
      metadata: { planId: plan.id, userId, referenceId: clientReferenceId },
      publishableKey: gateway.publishableKey,
      secretKeyEncrypted: gateway.secretKeyEncrypted,
    });
    if (!psp.ok || !psp.checkoutUrl) {
      return { status: 402, payload: { success: false, error: psp.error || copy.checkoutLivePspReq } };
    }
    liveCheckoutUrl = psp.checkoutUrl;
    gatewayTxId = psp.providerTxId || gatewayTxId;
  }

  const periodEnd = computeSubscriptionPeriodEnd(now, cycle);
  const { blocked, shouldInstantActivate } = resolveSubscriptionSandboxDecision({
    liveCheckoutUrl,
    isTestMode: gateway.isTestMode,
    amountTotal,
  });
  if (blocked) {
    return { status: 402, payload: { success: false, error: copy.checkoutProdSandboxErr } };
  }

  const isSandbox = Boolean(gateway.isTestMode);
  const invoice = await prisma.financialInvoice.create({
    data: {
      userId, planId: plan.id, billingCycle: cycle, couponCode: validCouponCode || null,
      invoiceNumber, amountSubtotal, discountAmount, vatRate: vat.vatRate, taxAmount: vat.taxAmount,
      amountTotal, zatcaQr: vat.zatcaQr, currency,
      presentmentCurrency: currency, presentmentAmount: amountTotal,
      settlementCurrency: currency, settlementAmount: amountTotal,
      baseCurrency: catalog.baseCurrency, baseAmount: baseAmountSnapshot, fxRateApplied: usdToTarget,
      isSandbox,
      status: "PENDING", gatewayCode: gateway.code, gatewayTxId, clientReferenceId,
    },
  });

  if (shouldInstantActivate) {
    await processPaymentSuccess({
      invoiceId: invoice.id, userId, planId: plan.id, billingCycle: cycle, currency,
      amountTotal, commissionableAmount: netSubtotal, gatewayCode: gateway.code, isSandbox, now, periodEnd, couponCode: validCouponCode,
    });
  }

  return {
    status: 200,
    payload: {
      success: true, activated: shouldInstantActivate, isSandbox: Boolean(gateway.isTestMode),
      checkoutUrl: liveCheckoutUrl || `/dashboard/settings?tab=subscription&invoice=${invoice.id}`,
      invoice: {
        id: invoice.id, invoiceNumber: invoice.invoiceNumber, amountTotal: invoice.amountTotal,
        taxAmount: invoice.taxAmount, vatRate: vat.vatRate, zatcaQr: vat.zatcaQr, currency: invoice.currency, planName: localizedPlanName,
      },
      gatewayTxId,
    },
  };
}
