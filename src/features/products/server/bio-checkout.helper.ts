import crypto from "crypto";
import type { DigitalProduct } from "@prisma/client";
import { prisma } from "@/shared/db";
import { createLivePspCheckoutSession } from "@/features/payments/services/psp-adapters.service";
import { applyImmediateOrderPaidEffectsTx } from "./checkout-fulfillment.service";
import { createChildBumpOrderTx } from "./order-bump.service";
import { fulfillDigitalOrderItem } from "./order-fulfillment.helper";
import { resolveDigitalDeliveryUrl } from "./digital-vault.service";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface ParsedBioCheckoutInput {
  productId: string;
  buyerEmail: string;
  buyerPhone: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  gatewayCodeInput: string;
  couponCode: string;
  includeOrderBump: boolean;
}

/** Parses and validates raw JSON body fields for bio store digital product checkout. */
export function parseBioCheckoutInput(body: Record<string, unknown>): ParsedBioCheckoutInput | null {
  const productId = typeof body.productId === "string" ? body.productId.trim() : "";
  const buyerEmail = typeof body.buyerEmail === "string" ? body.buyerEmail.trim().toLowerCase() : "";
  if (!productId || !buyerEmail || !EMAIL_REGEX.test(buyerEmail)) return null;

  return {
    productId,
    buyerEmail,
    buyerPhone: typeof body.buyerPhone === "string" && body.buyerPhone.trim() ? body.buyerPhone.trim() : null,
    utmSource: typeof body.utmSource === "string" && body.utmSource.trim() ? body.utmSource.trim() : null,
    utmMedium: typeof body.utmMedium === "string" && body.utmMedium.trim() ? body.utmMedium.trim() : null,
    utmCampaign: typeof body.utmCampaign === "string" && body.utmCampaign.trim() ? body.utmCampaign.trim() : null,
    gatewayCodeInput: typeof body.gatewayCode === "string" ? body.gatewayCode.trim() : "",
    couponCode: typeof body.couponCode === "string" ? body.couponCode : "",
    includeOrderBump: Boolean(body.includeOrderBump),
  };
}

export type BioGatewayResolution =
  | {
      ok: true;
      resolvedGatewayCode: string;
      isSandboxOrder: boolean;
      gatewayFeePercentage: number;
      gatewayFeeFixed: number;
      liveCheckoutUrl?: string;
      clientReferenceId: string;
      gatewayTxId: string;
    }
  | { ok: false; status: number; error: string };

/** Resolves the payment gateway and initiates a live PSP session when payable amount > 0. */
export async function resolveBioGatewayAndSession(params: {
  totalPayableAmount: number;
  gatewayCodeInput: string;
  currency: string;
  username: string;
  origin: string;
  productId: string;
  productTitle: string;
  creatorId: string;
  buyerEmail: string;
  bumpProduct: { id: string; title: string } | null;
}): Promise<BioGatewayResolution> {
  const clientReferenceId = `ord_${crypto.randomUUID()}`;
  if (params.totalPayableAmount <= 0) {
    return { ok: true, resolvedGatewayCode: "free", isSandboxOrder: false, gatewayFeePercentage: 0, gatewayFeeFixed: 0, clientReferenceId, gatewayTxId: clientReferenceId };
  }
  const gateway = await prisma.paymentGateway.findFirst({
    where: { ...(params.gatewayCodeInput ? { code: params.gatewayCodeInput } : {}), isEnabled: true, supportedCurrencies: { has: params.currency } },
    orderBy: { sortOrder: "asc" },
  });
  if (!gateway) return { ok: false, status: 400, error: "لا توجد بوابة دفع مفعلة لهذه العملة حالياً" };

  if (!gateway.isTestMode) {
    const baseUrl = (process.env.NEXTAUTH_URL || params.origin || "").replace(/\/$/, "");
    const psp = await createLivePspCheckoutSession({
      gatewayCode: gateway.code,
      referenceId: clientReferenceId,
      amount: params.totalPayableAmount,
      currency: params.currency,
      title: params.bumpProduct ? `${params.productTitle} + ${params.bumpProduct.title}` : params.productTitle,
      buyerEmail: params.buyerEmail,
      successUrl: `${baseUrl}/${encodeURIComponent(params.username)}?payment=success&ref=${encodeURIComponent(clientReferenceId)}`,
      cancelUrl: `${baseUrl}/${encodeURIComponent(params.username)}?payment=cancelled`,
      callbackUrl: `${baseUrl}/api/payments/webhook/${encodeURIComponent(gateway.code)}`,
      metadata: {
        productId: params.productId,
        bumpProductId: params.bumpProduct?.id || "",
        creatorId: params.creatorId,
        referenceId: clientReferenceId,
      },
      publishableKey: gateway.publishableKey,
      secretKeyEncrypted: gateway.secretKeyEncrypted,
    });
    if (!psp.ok || !psp.checkoutUrl) {
      return {
        ok: false,
        status: 402,
        error: psp.error || "تتطلب بوابات الدفع الحية إتمام المصادقة عبر مزود الدفع الخارجي",
      };
    }
    return {
      ok: true,
      resolvedGatewayCode: gateway.code,
      isSandboxOrder: false,
      gatewayFeePercentage: gateway.feePercentage || 0,
      gatewayFeeFixed: gateway.feeFixed || 0,
      liveCheckoutUrl: psp.checkoutUrl,
      clientReferenceId,
      gatewayTxId: psp.providerTxId || clientReferenceId,
    };
  }

  if (process.env.NODE_ENV === "production" && process.env.ALLOW_SANDBOX_CHECKOUT !== "true") {
    return { ok: false, status: 402, error: "بوابات الدفع الاختبارية غير مسموح بها في بيئة الإنتاج" };
  }

  return {
    ok: true,
    resolvedGatewayCode: gateway.code,
    isSandboxOrder: true,
    gatewayFeePercentage: gateway.feePercentage || 0,
    gatewayFeeFixed: gateway.feeFixed || 0,
    clientReferenceId,
    gatewayTxId: clientReferenceId,
  };
}

/** Persists parent DigitalOrder, optional child bump order, and immediate paid effects atomically. */
export async function persistBioCheckoutOrderTx(params: {
  product: DigitalProduct;
  pricedProduct: DigitalProduct;
  creatorId: string;
  input: ParsedBioCheckoutInput;
  appliedCouponCode: string | null;
  discountAmount: number;
  finalUnitAmount: number;
  isPendingLive: boolean;
  resolvedGatewayCode: string;
  gatewayTxId: string;
  clientReferenceId: string;
  isSandboxOrder: boolean;
  platformCommissionRate: number;
  gatewayFeePercentage?: number;
  gatewayFeeFixed?: number;
  gatewayFeeAmount: number;
  creatorNetAmount: number;
  affiliateCode: string | null;
  preferredLocale?: string | null;
  bumpRes: { hasBump: boolean; bumpProduct: DigitalProduct | null; bumpPrice: number };
}) {
  const { product, input } = params;
  const { created, bumpOrder } = await prisma.$transaction(async (tx) => {
    const created = await tx.digitalOrder.create({
      data: {
        productId: product.id,
        creatorId: params.creatorId,
        buyerEmail: input.buyerEmail,
        buyerPhone: input.buyerPhone,
        couponCode: params.appliedCouponCode,
        discountAmount: params.discountAmount,
        utmSource: input.utmSource,
        utmMedium: input.utmMedium,
        utmCampaign: input.utmCampaign,
        amount: params.finalUnitAmount,
        currency: product.currency,
        status: params.isPendingLive ? "PENDING" : "PAID",
        gatewayCode: params.resolvedGatewayCode,
        gatewayTxId: params.gatewayTxId,
        clientReferenceId: params.clientReferenceId,
        isSandbox: params.isSandboxOrder,
        platformCommissionRate: params.platformCommissionRate,
        gatewayFeeAmount: params.gatewayFeeAmount,
        creatorNetAmount: params.creatorNetAmount,
        deliveryUrl: params.isPendingLive
          ? null
          : resolveDigitalDeliveryUrl({
              productId: product.id,
              buyerEmail: input.buyerEmail,
              productType: product.productType,
              vaultAssetKey: product.vaultAssetKey,
              fileUrl: product.fileUrl,
            }),
        ...(params.preferredLocale ? { preferredLocale: params.preferredLocale } : {}),
        affiliateCode: params.affiliateCode,
      },
    });
    if (!params.isPendingLive) {
      await applyImmediateOrderPaidEffectsTx({
        tx,
        productId: product.id,
        productTitle: product.title,
        creatorId: params.creatorId,
        orderId: created.id,
        currency: product.currency,
        appliedCouponCode: params.appliedCouponCode,
        isSandboxOrder: params.isSandboxOrder,
        creatorNetAmount: params.creatorNetAmount,
        stockLimit: product.stockLimit,
      });
    }
    let bumpOrder = null;
    if (params.bumpRes.hasBump && params.bumpRes.bumpProduct) {
      bumpOrder = await createChildBumpOrderTx({
        tx,
        mainProduct: params.pricedProduct,
        bumpProduct: params.bumpRes.bumpProduct,
        parentOrderId: created.id,
        buyerEmail: input.buyerEmail,
        bumpPrice: params.bumpRes.bumpPrice,
        gatewayCode: params.resolvedGatewayCode,
        gatewayTxId: params.gatewayTxId,
        clientReferenceId: params.clientReferenceId,
        isSandbox: params.isSandboxOrder,
        platformCommissionRate: params.platformCommissionRate,
        gatewayFeePercentage: params.gatewayFeePercentage,
        gatewayFeeFixed: params.gatewayFeeFixed,
        isPendingLive: params.isPendingLive,
      });
    }
    return { created, bumpOrder };
  });
  if (!params.isPendingLive && bumpOrder && params.bumpRes.bumpProduct) {
    const bp = params.bumpRes.bumpProduct;
    await fulfillDigitalOrderItem({
      orderId: bumpOrder.id, creatorId: bp.creatorId, productId: bp.id, productTitle: bp.title, productType: bp.productType,
      bundleProductIds: bp.bundleProductIds, buyerEmail: input.buyerEmail, vaultAssetKey: bp.vaultAssetKey, fileUrl: bp.fileUrl, existingDeliveryUrl: bumpOrder.deliveryUrl,
    });
  }
  return created;
}
