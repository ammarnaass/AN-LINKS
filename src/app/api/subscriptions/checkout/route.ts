import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { prisma } from "@/shared/db";
import { processPaymentSuccess } from "@/features/subscriptions/services/webhook-lifecycle.service";
import {
  UnavailableBillingCycleError,
  buildSubscriptionClientReferenceId,
  computeSubscriptionPeriodEnd,
  normalizeBillingCycle,
  resolveSubscriptionCouponDiscount,
  resolveSubscriptionSandboxDecision,
  resolveSubscriptionSubtotal,
} from "@/features/subscriptions/server/subscription-checkout.helper";
import { computeVatBreakdown } from "@/features/payments/services/zatca-tlv.service";
import { createLivePspCheckoutSession } from "@/features/payments/services/psp-adapters.service";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getCommercialApiCopy } from "@/shared/i18n/utils/commerce-api-i18n";

interface CheckoutRequestBody {
  planId?: string;
  planSlug?: string;
  billingCycle?: "MONTHLY" | "YEARLY" | "LIFETIME";
  interval?: string;
  currency?: string;
  couponCode?: string;
  gatewayCode?: string;
  gatewayId?: string;
}

export async function POST(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;
  const reqLocale = resolveApiLocale(request);
  const copy = getCommercialApiCopy(reqLocale);

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, error: copy.checkoutAuth },
        { status: 401 }
      );
    }
    const userId = session.user.id;
    const limited = await enforceRateLimitAsync(
      request,
      "subscription_checkout",
      { maxAttempts: 10, windowMs: 60 * 1000 },
      userId
    );
    if (limited) return limited;

    const body: CheckoutRequestBody | null = await request.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ success: false, error: copy.checkoutBodyInvalid }, { status: 400 });
    }

    const cycle = normalizeBillingCycle(body.billingCycle || body.interval);
    const rawGateway = (body.gatewayCode || body.gatewayId || "mada").trim();
    const currency = (body.currency || "SAR").trim().toUpperCase();

    const plan = body.planId
      ? await prisma.subscriptionPlan.findUnique({ where: { id: body.planId }, include: { prices: true } })
      : body.planSlug
        ? await prisma.subscriptionPlan.findFirst({
            where: { slug: body.planSlug.toLowerCase().trim(), isActive: true },
            include: { prices: true },
          })
        : null;

    if (!plan || !plan.isActive) {
      return NextResponse.json({ success: false, error: copy.checkoutPlanMissing }, { status: 400 });
    }

    const gateway = await prisma.paymentGateway.findFirst({
      where: { code: rawGateway, isEnabled: true },
    });
    if (!gateway) {
      return NextResponse.json({ success: false, error: copy.checkoutGatewayMissing }, { status: 400 });
    }

    const gwLabel = reqLocale === "ar" ? gateway.nameAr : (gateway.nameEn || gateway.nameAr);
    if (gateway.supportedCurrencies?.length > 0 && !gateway.supportedCurrencies.includes(currency)) {
      return NextResponse.json(
        { success: false, error: copy.checkoutUnsupportedCurr(gwLabel, currency) },
        { status: 400 }
      );
    }

    const currConfig = await prisma.currencyConfig.findUnique({ where: { code: currency } });
    if (!currConfig?.exchangeRateToUSD && currency !== "USD" && currency !== "SAR") {
      return NextResponse.json(
        { success: false, error: copy.checkoutFxErr(currency) },
        { status: 400 }
      );
    }
    const usdToTarget =
      currConfig?.exchangeRateToUSD && currConfig.exchangeRateToUSD > 0
        ? currConfig.exchangeRateToUSD
        : currency === "USD"
          ? 1.0
          : 3.7508;

    const now = new Date();
    const amountSubtotal = await resolveSubscriptionSubtotal({
      planSlug: plan.slug,
      prices: plan.prices,
      cycle,
      currency,
      usdToTarget,
    });
    const hasExplicitCoupon = typeof body.couponCode === "string" && body.couponCode.trim().length > 0;
    const { discountAmount, validCouponCode, error: couponError } = await resolveSubscriptionCouponDiscount({
      couponCode: body.couponCode,
      userId,
      planSlug: plan.slug,
      amountSubtotal,
      now,
    });
    if (hasExplicitCoupon && (!validCouponCode || couponError)) {
      return NextResponse.json(
        { success: false, error: couponError || copy.checkoutInvalidCoupon },
        { status: 400 }
      );
    }

    const localizedPlanName = reqLocale === "ar" ? plan.nameAr : (plan.nameEn || plan.nameAr);
    const netSubtotal = Math.max(0, Math.round((amountSubtotal - discountAmount) * 100) / 100);
    const vat = computeVatBreakdown({ netSubtotal, currency, timestamp: now });
    const amountTotal = vat.amountTotal;
    const invoiceNumber = `INV-${Date.now()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
    const clientReferenceId = buildSubscriptionClientReferenceId(gateway.code);
    let gatewayTxId = clientReferenceId;
    let liveCheckoutUrl: string | undefined;

    if (gateway.isTestMode === false && amountTotal > 0) {
      const baseUrl = (process.env.NEXTAUTH_URL || request.nextUrl.origin || "").replace(/\/$/, "");
      const psp = await createLivePspCheckoutSession({
        gatewayCode: gateway.code,
        referenceId: clientReferenceId,
        amount: amountTotal,
        currency,
        title: copy.subPrefix(localizedPlanName),
        buyerEmail: session.user.email || `${userId}@anlinks.local`,
        successUrl: `${baseUrl}/dashboard/settings?tab=subscription&ref=${encodeURIComponent(clientReferenceId)}`,
        cancelUrl: `${baseUrl}/pricing?cancelled=1`,
        callbackUrl: `${baseUrl}/api/subscriptions/webhooks/${encodeURIComponent(gateway.code)}`,
        metadata: { planId: plan.id, userId, referenceId: clientReferenceId },
        publishableKey: gateway.publishableKey,
        secretKeyEncrypted: gateway.secretKeyEncrypted,
      });
      if (!psp.ok || !psp.checkoutUrl) {
        return NextResponse.json(
          { success: false, error: psp.error || copy.checkoutLivePspReq },
          { status: 402 }
        );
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
      return NextResponse.json(
        { success: false, error: copy.checkoutProdSandboxErr },
        { status: 402 }
      );
    }

    const invoice = await prisma.financialInvoice.create({
      data: {
        userId,
        planId: plan.id,
        billingCycle: cycle,
        couponCode: validCouponCode || null,
        invoiceNumber,
        amountSubtotal,
        discountAmount,
        vatRate: vat.vatRate,
        taxAmount: vat.taxAmount,
        amountTotal,
        zatcaQr: vat.zatcaQr,
        currency,
        status: "PENDING",
        gatewayCode: gateway.code,
        gatewayTxId,
        clientReferenceId,
      },
    });

    if (shouldInstantActivate) {
      await processPaymentSuccess({
        invoiceId: invoice.id,
        userId,
        planId: plan.id,
        billingCycle: cycle,
        currency,
        amountTotal,
        commissionableAmount: netSubtotal,
        gatewayCode: gateway.code,
        now,
        periodEnd,
        couponCode: validCouponCode,
      });
    }

    return NextResponse.json({
      success: true,
      activated: shouldInstantActivate,
      isSandbox: Boolean(gateway.isTestMode),
      checkoutUrl: liveCheckoutUrl || `/dashboard/settings?tab=subscription&invoice=${invoice.id}`,
      invoice: {
        id: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        amountTotal: invoice.amountTotal,
        taxAmount: invoice.taxAmount,
        vatRate: vat.vatRate,
        zatcaQr: vat.zatcaQr,
        currency: invoice.currency,
        planName: localizedPlanName,
      },
      gatewayTxId,
    });
  } catch (error) {
    if (error instanceof UnavailableBillingCycleError) {
      return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
    console.error("Error creating checkout session:", error);
    return NextResponse.json({ success: false, error: copy.checkoutCreateErr }, { status: 500 });
  }
}
