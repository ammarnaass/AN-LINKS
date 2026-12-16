import type { DigitalProduct } from "@prisma/client";
import { prisma } from "@/shared/db";
import { applyImmediateOrderPaidEffectsTx } from "./checkout-fulfillment.service";
import { createChildBumpOrderTx } from "./order-bump.service";
import { fulfillDigitalOrderItem } from "./order-fulfillment.helper";
import { resolveDigitalDeliveryUrl } from "./digital-vault.service";
import type { ParsedBioCheckoutInput } from "../types/bio-checkout.types";

export interface PersistBioCheckoutOrderParams {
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
  presentmentCurrency?: string | null;
  presentmentAmount?: number | null;
  settlementCurrency?: string | null;
  settlementAmount?: number | null;
  baseCurrency?: string | null;
  baseAmount?: number | null;
  fxRateApplied?: number | null;
  bumpRes: { hasBump: boolean; bumpProduct: DigitalProduct | null; bumpPrice: number };
}

/** Persists parent DigitalOrder, optional child bump order, and immediate paid effects atomically. */
export async function persistBioCheckoutOrderTx(params: PersistBioCheckoutOrderParams) {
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
        ...(params.presentmentCurrency ? { presentmentCurrency: params.presentmentCurrency } : {}),
        ...(typeof params.presentmentAmount === "number" ? { presentmentAmount: params.presentmentAmount } : {}),
        ...(params.settlementCurrency ? { settlementCurrency: params.settlementCurrency } : {}),
        ...(typeof params.settlementAmount === "number" ? { settlementAmount: params.settlementAmount } : {}),
        ...(params.baseCurrency ? { baseCurrency: params.baseCurrency } : {}),
        ...(typeof params.baseAmount === "number" ? { baseAmount: params.baseAmount } : {}),
        ...(typeof params.fxRateApplied === "number" ? { fxRateApplied: params.fxRateApplied } : {}),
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
