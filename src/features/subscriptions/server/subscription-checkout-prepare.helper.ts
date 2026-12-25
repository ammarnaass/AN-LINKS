import crypto from "node:crypto";
import { prisma } from "@/shared/db";
import { roundMoney } from "@/shared/lib/money";
import { computeVatBreakdown } from "@/shared/lib/zatca-tlv";
import { convertWithCatalog, getActiveCurrencyCatalog } from "@/shared/server/currency-catalog.server";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import { getCommercialApiCopy } from "@/shared/i18n/utils/commerce-api-i18n";
import {
  buildSubscriptionClientReferenceId,
  normalizeBillingCycle,
  resolveSubscriptionCouponDiscount,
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

/** Validates plan, currency, gateway, coupon, and computes VAT/FX invoice snapshot. */
export async function prepareSubscriptionCheckoutContext(params: {
  userId: string;
  reqLocale: Locale;
  body: SubscriptionCheckoutBody;
}) {
  const { userId, reqLocale, body } = params;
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
    return { ok: false as const, status: 400, payload: { success: false, error: copy.checkoutPlanMissing } };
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
    return { ok: false as const, status: 400, payload: { success: false, error: copy.checkoutGatewayMissing } };
  }

  const gwLabel = reqLocale === "ar" ? gateway.nameAr : (gateway.nameEn || gateway.nameAr);
  if (gateway.supportedCurrencies?.length > 0 && !gateway.supportedCurrencies.includes(currency)) {
    return { ok: false as const, status: 400, payload: { success: false, error: copy.checkoutUnsupportedCurr(gwLabel, currency) } };
  }

  const currConfig = await prisma.currencyConfig.findUnique({ where: { code: currency } });
  if (currConfig && currConfig.isActive === false) {
    return { ok: false as const, status: 400, payload: { success: false, error: copy.checkoutFxErr(currency) } };
  }
  if (!currConfig?.exchangeRateToUSD && !catalog.numericRateMap[currency] && currency !== "USD" && currency !== "SAR") {
    return { ok: false as const, status: 400, payload: { success: false, error: copy.checkoutFxErr(currency) } };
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
    return { ok: false as const, status: 400, payload: { success: false, error: couponError || copy.checkoutInvalidCoupon } };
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

  return {
    ok: true as const,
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
  };
}
