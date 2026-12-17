import crypto from "node:crypto";
import { prisma } from "@/shared/db";
import { roundMoney } from "@/shared/lib/money";
import { computeVatBreakdown } from "@/shared/lib/zatca-tlv";
import { convertWithCatalog, getActiveCurrencyCatalog } from "@/shared/server/currency-catalog.server";
import { createLivePspCheckoutSession } from "@/features/payments/server";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import { getCommercialApiCopy } from "@/shared/i18n/utils/commerce-api-i18n";
import { processPaymentSuccess } from "./webhook-lifecycle.service";
import {
  buildSubscriptionClientReferenceId,
  computeSubscriptionPeriodEnd,
  normalizeBillingCycle,
  resolveSubscriptionCouponDiscount,
  resolveSubscriptionSandboxDecision,
  resolveSubscriptionSubtotal,
} from "./subscription-checkout.helper";

export interface SubscriptionCheckoutBody {
  planId?: string;
  planSlug?: string;
  billingCycle?: "MONTHLY" | "YEARLY" | "LIFETIME";
  interval?: string;
  currency?: string;
  couponCode?: string;
  gatewayCode?: string;
  gatewayId?: string;
}

/** Validates plan/gateway/coupon, creates FinancialInvoice, and launches live PSP or sandbox activation. */
export async function executeSubscriptionCheckout(params: {
  userId: string;
  userEmail?: string | null;
  reqOrigin: string;
  reqLocale: Locale;
  body: SubscriptionCheckoutBody;
}) {
  const { userId, userEmail, reqOrigin, reqLocale, body } = params;
  const copy = getCommercialApiCopy(reqLocale);
  const cycle = normalizeBillingCycle(body.billingCycle || body.interval);
  const rawCurrency = body.currency ? body.currency.trim().toUpperCase() : "";
  const rawGateway = body.gatewayCode || body.gatewayId ? String(body.gatewayCode || body.gatewayId).trim() : "";

  const plan = body.planId
    ? await prisma.subscriptionPlan.findUnique({ where: { id: body.planId }, include: { prices: true } })
    : body.planSlug
      ? await prisma.subscriptionPlan.findFirst({ where: { slug: body.planSlug.toLowerCase().trim(), isActive: true }, include: { prices: true } })
      : null;
  if (!plan || !plan.isActive) {
    return { status: 400, payload: { success: false, error: copy.checkoutPlanMissing } };
  }

  const catalog = await getActiveCurrencyCatalog();
  const currency = rawCurrency || catalog.baseCurrency;

  const gateway = rawGateway
    ? await prisma.paymentGateway.findFirst({ where: { code: rawGateway, isEnabled: true } })
    : (await prisma.paymentGateway.findFirst({
        where: { isEnabled: true, supportedCurrencies: { has: currency } },
        orderBy: { sortOrder: "asc" },
      })) ||
      (await prisma.paymentGateway.findFirst({ where: { isEnabled: true }, orderBy: { sortOrder: "asc" } }));
  if (!gateway) {
    return { status: 400, payload: { success: false, error: copy.checkoutGatewayMissing } };
  }

  const gwLabel = reqLocale === "ar" ? gateway.nameAr : (gateway.nameEn || gateway.nameAr);
  if (gateway.supportedCurrencies?.length > 0 && !gateway.supportedCurrencies.includes(currency)) {
    return { status: 400, payload: { success: false, error: copy.checkoutUnsupportedCurr(gwLabel, currency) } };
  }

  const currConfig = await prisma.currencyConfig.findUnique({ where: { code: currency } });
  if (currConfig && currConfig.isActive === false) {
    return { status: 400, payload: { success: false, error: copy.checkoutFxErr(currency) } };
  }
  if (!currConfig?.exchangeRateToUSD && !catalog.numericRateMap[currency] && currency !== "USD" && currency !== "SAR") {
    return { status: 400, payload: { success: false, error: copy.checkoutFxErr(currency) } };
  }

  const usdToTarget =
    currConfig?.exchangeRateToUSD && currConfig.exchangeRateToUSD > 0
      ? currConfig.exchangeRateToUSD
      : catalog.numericRateMap[currency] || (currency === "USD" ? 1.0 : 3.7508);

  const now = new Date();
  const amountSubtotal = await resolveSubscriptionSubtotal({ planSlug: plan.slug, prices: plan.prices, cycle, currency, usdToTarget });
  const hasExplicitCoupon = typeof body.couponCode === "string" && body.couponCode.trim().length > 0;
  const { discountAmount, validCouponCode, error: couponError } = await resolveSubscriptionCouponDiscount({
    couponCode: body.couponCode,
    userId,
    planSlug: plan.slug,
    amountSubtotal,
    currency,
    baseCurrency: catalog.baseCurrency,
    specs: catalog.rateMap,
    now,
  });
  if (hasExplicitCoupon && (!validCouponCode || couponError)) {
    return { status: 400, payload: { success: false, error: couponError || copy.checkoutInvalidCoupon } };
  }

  const localizedPlanName = reqLocale === "ar" ? plan.nameAr : (plan.nameEn || plan.nameAr);
  const netSubtotal = Math.max(0, roundMoney(amountSubtotal - discountAmount, currency));
  const sarRate = catalog.numericRateMap.SAR || 3.7508;
  const fxRateToSar = currency === "SAR" ? 1.0 : sarRate / usdToTarget;
  const vat = computeVatBreakdown({ netSubtotal, currency, fxRateToSar, timestamp: now });
  const amountTotal = vat.amountTotal;
  const baseAmountSnapshot = convertWithCatalog(amountTotal, currency, catalog.baseCurrency, catalog);
  const invoiceNumber = `INV-${Date.now()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
  const clientReferenceId = buildSubscriptionClientReferenceId(gateway.code);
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
