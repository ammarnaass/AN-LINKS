import crypto from "node:crypto";
import { prisma } from "@/shared/db";
import { createEntitlementToken, resolveMediaEntitlementSecret } from "@/features/bio/server";
import { calculateCommerceSettlement, resolveCreatorPlanCommissionRate } from "@/features/payments/server";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";
import {
  buildCheckoutResponseMessage,
  runPaidOrderSideEffects,
} from "./checkout-fulfillment.service";
import { resolveCheckoutUnitPricing } from "./checkout-pricing.helper";
import { resolvePrimaryCoursePortalUrl } from "./order-access-email.helper";
import { resolveOrderBumpForCheckout } from "./order-bump.service";
import { assertProductStockAvailableWithPending } from "./atomic-commerce-guards.helper";
import {
  parseBioCheckoutInput,
  persistBioCheckoutOrderTx,
  resolveBioGatewayAndSession,
} from "./bio-checkout.helper";

/** Executes validation, stock check, pricing, gateway session, and order persistence for bio checkout. */
export async function executeBioStoreCheckout(params: {
  username: string;
  body: Record<string, unknown>;
  reqLocale: Locale;
  countryHeader: string | null;
  origin: string;
  rawRefCode: string | null;
}) {
  const { username, body, reqLocale, countryHeader, origin, rawRefCode } = params;
  const t = getPublicApiCopy(reqLocale);
  const input = parseBioCheckoutInput(body);
  if (!input) return { ok: false as const, status: 400, error: t.checkoutBadEmail };

  const creator = await prisma.user.findUnique({
    where: { username: username.toLowerCase().trim() },
    select: { id: true, isSuspended: true, profile: { select: { whatsappAlertsEnabled: true } } },
  });
  if (!creator || creator.isSuspended) {
    return { ok: false as const, status: 404, error: t.accountUnavailable };
  }

  const product = await prisma.digitalProduct.findFirst({
    where: { id: input.productId, creatorId: creator.id, isActive: true },
  });
  if (!product) return { ok: false as const, status: 404, error: t.productUnavailable };

  try {
    await assertProductStockAvailableWithPending(product);
  } catch {
    return { ok: false as const, status: 409, error: t.stockExhausted };
  }

  const pricing = await resolveCheckoutUnitPricing({
    creatorId: creator.id,
    product,
    countryHeader,
    couponCodeInput: input.couponCode,
  });
  if (!pricing.ok) return { ok: false as const, status: 400, error: pricing.error || t.invalidCoupon };

  const { finalUnitAmount, discountAmount, appliedCouponCode } = pricing;
  const pricedProduct = { ...product, price: finalUnitAmount };
  const bumpRes = await resolveOrderBumpForCheckout(pricedProduct, input.includeOrderBump);
  if (bumpRes.hasBump && bumpRes.bumpProduct) {
    try {
      await assertProductStockAvailableWithPending(bumpRes.bumpProduct);
    } catch {
      return { ok: false as const, status: 409, error: t.bumpStockExhausted };
    }
  }

  const totalPayableAmount = bumpRes.totalAmount;
  const gatewayRes = await resolveBioGatewayAndSession({
    totalPayableAmount,
    gatewayCodeInput: input.gatewayCodeInput,
    currency: product.currency,
    username,
    origin,
    productId: product.id,
    productTitle: product.title,
    creatorId: creator.id,
    buyerEmail: input.buyerEmail,
    bumpProduct: bumpRes.bumpProduct,
  });
  if (!gatewayRes.ok) return { ok: false as const, status: gatewayRes.status, error: gatewayRes.error };

  const {
    resolvedGatewayCode,
    isSandboxOrder,
    gatewayFeePercentage,
    gatewayFeeFixed,
    liveCheckoutUrl,
    clientReferenceId,
    gatewayTxId,
  } = gatewayRes;

  const platformCommissionRate = await resolveCreatorPlanCommissionRate(prisma, creator.id);
  const totalSettlement = calculateCommerceSettlement({
    amount: totalPayableAmount,
    commissionRate: platformCommissionRate,
    gatewayFeePercentage,
    gatewayFeeFixed,
    isSandbox: isSandboxOrder,
  });
  const pct = Math.max(0, Number(gatewayFeePercentage) || 0);
  const bumpGatewayFee =
    bumpRes.hasBump && !isSandboxOrder ? Math.round(bumpRes.bumpPrice * (pct / 100) * 100) / 100 : 0;
  const gatewayFeeAmount =
    finalUnitAmount > 0 ? Math.max(0, Math.round((totalSettlement.gatewayFeeAmount - bumpGatewayFee) * 100) / 100) : 0;
  const parentCommission = isSandboxOrder ? 0 : Math.round(finalUnitAmount * (platformCommissionRate / 100) * 100) / 100;
  const creatorNetAmount = isSandboxOrder
    ? 0
    : Math.max(0, Math.round((finalUnitAmount - parentCommission - gatewayFeeAmount) * 100) / 100);

  const isPendingLive = Boolean(liveCheckoutUrl);
  const eligibleRefCode = !isSandboxOrder && totalPayableAmount > 0 ? rawRefCode : null;
  const isGatedMedia = product.productType === "LOCKED_MEDIA";
  const entitlementToken =
    !isPendingLive && isGatedMedia ? createEntitlementToken(product.id, input.buyerEmail, resolveMediaEntitlementSecret()) : null;

  const order = await persistBioCheckoutOrderTx({
    product,
    pricedProduct,
    creatorId: creator.id,
    input,
    appliedCouponCode,
    discountAmount,
    finalUnitAmount,
    isPendingLive,
    resolvedGatewayCode,
    gatewayTxId,
    clientReferenceId,
    isSandboxOrder,
    platformCommissionRate,
    gatewayFeePercentage,
    gatewayFeeFixed: finalUnitAmount <= 0 ? gatewayFeeFixed : 0,
    gatewayFeeAmount,
    creatorNetAmount,
    affiliateCode: eligibleRefCode,
    preferredLocale: reqLocale,
    bumpRes,
  });

  let coursePortalUrl: string | null = null;
  let primaryDeliveryUrl: string | null = null;
  let bundleDeliverables: { productId: string; productTitle: string; productType: string; accessUrl: string | null }[] = [];
  if (!isPendingLive) {
    const sideEffects = await runPaidOrderSideEffects({
      orderId: order.id, createdAt: order.createdAt, creatorId: creator.id,
      whatsappEnabled: Boolean(creator.profile?.whatsappAlertsEnabled),
      productId: product.id, productTitle: product.title, productType: product.productType,
      bundleProductIds: product.bundleProductIds, buyerEmail: input.buyerEmail, buyerPhone: input.buyerPhone,
      amount: totalPayableAmount, currency: product.currency, gatewayCode: resolvedGatewayCode,
      isSandbox: isSandboxOrder, hasOrderBump: bumpRes.hasBump, affiliateCode: eligibleRefCode,
      deliveryUrl: order.deliveryUrl, locale: reqLocale,
    });
    coursePortalUrl = sideEffects.coursePortalUrl;
    bundleDeliverables = sideEffects.bundleDeliverables;
    primaryDeliveryUrl = resolvePrimaryCoursePortalUrl(coursePortalUrl, bundleDeliverables);
    if (primaryDeliveryUrl && typeof prisma.digitalOrder?.update === "function") {
      await prisma.digitalOrder.update({ where: { id: order.id }, data: { deliveryUrl: primaryDeliveryUrl } }).catch(() => {});
    }
  }

  const message = buildCheckoutResponseMessage({
    isPendingLive, productType: product.productType, isGatedMedia, coursePortalUrl, locale: reqLocale,
  });
  const claimSig = isPendingLive
    ? crypto.createHmac("sha256", resolveMediaEntitlementSecret()).update(`claim:${clientReferenceId}`).digest("hex")
    : null;

  return {
    ok: true as const,
    claimSig,
    payload: {
      success: true, pending: isPendingLive, checkoutUrl: liveCheckoutUrl, claimRef: clientReferenceId,
      orderId: order.id, isSandbox: isSandboxOrder, gatewayCode: resolvedGatewayCode, entitlementToken,
      hasOrderBump: bumpRes.hasBump, totalPaid: totalPayableAmount, bundleDeliverables,
      deliveryUrl: isPendingLive || isGatedMedia ? null : (primaryDeliveryUrl || order.deliveryUrl), message,
    },
  };
}
