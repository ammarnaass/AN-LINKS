import type { Locale } from "@/shared/i18n/types/i18n.types";
import { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";
import { buildCheckoutResponseMessage } from "./checkout-fulfillment.service";
import { resolveCheckoutUnitPricing } from "./checkout-pricing.helper";
import { resolveOrderBumpForCheckout } from "./order-bump.service";
import { assertProductStockAvailableWithPending } from "./atomic-commerce-guards.helper";
import { parseBioCheckoutInput, persistBioCheckoutOrderTx, resolveBioGatewayAndSession } from "./bio-checkout.helper";
import { computeBioCheckoutSettlement } from "./bio-checkout-settlement.helper";
import { fulfillImmediateBioOrder, loadBioCheckoutTarget } from "./bio-checkout-fulfillment.helper";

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

  const target = await loadBioCheckoutTarget(username, input.productId, t);
  if (!target.ok) return { ok: false as const, status: target.status, error: target.error };
  const { creator, product } = target;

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
  const isPendingLive = Boolean(liveCheckoutUrl);

  const settlement = await computeBioCheckoutSettlement({
    creatorId: creator.id,
    productId: product.id,
    productType: product.productType,
    buyerEmail: input.buyerEmail,
    finalUnitAmount,
    totalPayableAmount,
    hasBump: bumpRes.hasBump,
    bumpPrice: bumpRes.bumpPrice,
    gatewayFeePercentage,
    gatewayFeeFixed,
    isSandboxOrder,
    isPendingLive,
    clientReferenceId,
  });

  const eligibleRefCode = !isSandboxOrder && totalPayableAmount > 0 ? rawRefCode : null;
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
    platformCommissionRate: settlement.platformCommissionRate,
    gatewayFeePercentage,
    gatewayFeeFixed: finalUnitAmount <= 0 ? gatewayFeeFixed : 0,
    gatewayFeeAmount: settlement.gatewayFeeAmount,
    creatorNetAmount: settlement.creatorNetAmount,
    affiliateCode: eligibleRefCode,
    preferredLocale: reqLocale,
    bumpRes,
  });

  let coursePortalUrl: string | null = null;
  let primaryDeliveryUrl: string | null = null;
  let bundleDeliverables: { productId: string; productTitle: string; productType: string; accessUrl: string | null }[] = [];
  if (!isPendingLive) {
    const fulfilled = await fulfillImmediateBioOrder({
      orderId: order.id, createdAt: order.createdAt, creatorId: creator.id,
      whatsappEnabled: Boolean(creator.profile?.whatsappAlertsEnabled),
      productId: product.id, productTitle: product.title, productType: product.productType,
      bundleProductIds: product.bundleProductIds, buyerEmail: input.buyerEmail, buyerPhone: input.buyerPhone,
      amount: totalPayableAmount, currency: product.currency, gatewayCode: resolvedGatewayCode,
      isSandbox: isSandboxOrder, hasOrderBump: bumpRes.hasBump, affiliateCode: eligibleRefCode,
      deliveryUrl: order.deliveryUrl, locale: reqLocale,
    });
    coursePortalUrl = fulfilled.coursePortalUrl;
    bundleDeliverables = fulfilled.bundleDeliverables;
    primaryDeliveryUrl = fulfilled.primaryDeliveryUrl;
  }

  const message = buildCheckoutResponseMessage({
    isPendingLive, productType: product.productType, isGatedMedia: settlement.isGatedMedia, coursePortalUrl, locale: reqLocale,
  });

  return {
    ok: true as const,
    claimSig: settlement.claimSig,
    payload: {
      success: true, pending: isPendingLive, checkoutUrl: liveCheckoutUrl, claimRef: clientReferenceId,
      orderId: order.id, isSandbox: isSandboxOrder, gatewayCode: resolvedGatewayCode, entitlementToken: settlement.entitlementToken,
      hasOrderBump: bumpRes.hasBump, totalPaid: totalPayableAmount, bundleDeliverables,
      deliveryUrl: isPendingLive || settlement.isGatedMedia ? null : (primaryDeliveryUrl || order.deliveryUrl), message,
    },
  };
}
