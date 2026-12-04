import { prisma } from "@/shared/db";
import { DigitalProduct, DigitalOrder, Prisma } from "@prisma/client";
import { resolveDigitalDeliveryUrl } from "./digital-vault.service";
import { incrementProductSalesAtomicTx } from "./atomic-commerce-guards.helper";

export interface ResolvedBumpResult {
  hasBump: boolean;
  bumpProduct: DigitalProduct | null;
  bumpPrice: number;
  totalAmount: number;
}

export async function resolveOrderBumpForCheckout(
  mainProduct: DigitalProduct,
  includeBump?: boolean
): Promise<ResolvedBumpResult> {
  if (
    !includeBump ||
    !mainProduct.isOrderBumpActive ||
    !mainProduct.orderBumpProductId
  ) {
    return {
      hasBump: false,
      bumpProduct: null,
      bumpPrice: 0,
      totalAmount: mainProduct.price,
    };
  }

  const bumpProduct = await prisma.digitalProduct.findFirst({
    where: {
      id: mainProduct.orderBumpProductId,
      creatorId: mainProduct.creatorId,
      isActive: true,
    },
  });

  if (!bumpProduct) {
    return {
      hasBump: false,
      bumpProduct: null,
      bumpPrice: 0,
      totalAmount: mainProduct.price,
    };
  }

  const bumpPrice = mainProduct.bumpPrice ?? bumpProduct.price;
  const totalAmount = Math.round((mainProduct.price + bumpPrice) * 100) / 100;

  return {
    hasBump: true,
    bumpProduct,
    bumpPrice,
    totalAmount,
  };
}

export interface CreateBumpOrderTxInput {
  tx: Prisma.TransactionClient;
  mainProduct: DigitalProduct;
  bumpProduct: DigitalProduct;
  parentOrderId: string;
  buyerEmail: string;
  bumpPrice: number;
  gatewayCode: string;
  gatewayTxId: string;
  clientReferenceId: string;
  isSandbox: boolean;
  platformCommissionRate: number;
  isPendingLive: boolean;
}

export async function createChildBumpOrderTx(
  input: CreateBumpOrderTxInput
): Promise<DigitalOrder> {
  const {
    tx,
    bumpProduct,
    parentOrderId,
    buyerEmail,
    bumpPrice,
    gatewayCode,
    gatewayTxId,
    clientReferenceId,
    isSandbox,
    platformCommissionRate,
    isPendingLive,
  } = input;

  const bumpCommission = Math.round(bumpPrice * (platformCommissionRate / 100) * 100) / 100;
  const bumpNetAmount = Math.max(0, Math.round((bumpPrice - bumpCommission) * 100) / 100);

  const bumpOrder = await tx.digitalOrder.create({
    data: {
      productId: bumpProduct.id,
      creatorId: bumpProduct.creatorId,
      buyerEmail,
      amount: bumpPrice,
      currency: bumpProduct.currency,
      status: isPendingLive ? "PENDING" : "PAID",
      gatewayCode,
      gatewayTxId,
      clientReferenceId: `${clientReferenceId}_bump`,
      isSandbox,
      platformCommissionRate,
      creatorNetAmount: bumpNetAmount,
      deliveryUrl: isPendingLive
        ? null
        : resolveDigitalDeliveryUrl({
            productId: bumpProduct.id,
            buyerEmail,
            productType: bumpProduct.productType,
            vaultAssetKey: bumpProduct.vaultAssetKey,
            fileUrl: bumpProduct.fileUrl,
          }),
      isOrderBump: true,
      parentOrderId,
      bumpReferenceId: clientReferenceId,
    },
  });

  if (!isPendingLive) {
    await incrementProductSalesAtomicTx({
      tx,
      productId: bumpProduct.id,
      stockLimit: bumpProduct.stockLimit,
    });

    if (
      typeof tx.creatorLedgerEntry?.upsert === "function" &&
      !isSandbox &&
      bumpNetAmount > 0
    ) {
      await tx.creatorLedgerEntry.upsert({
        where: { idempotencyKey: `order_bump:${bumpOrder.id}` },
        update: {},
        create: {
          userId: bumpProduct.creatorId,
          type: "CREDIT",
          sourceType: "DIGITAL_ORDER",
          sourceId: bumpOrder.id,
          amount: bumpNetAmount,
          currency: bumpProduct.currency,
          description: `عرض إضافي (Order Bump): ${bumpProduct.title}`,
          idempotencyKey: `order_bump:${bumpOrder.id}`,
        },
      });
    }
  }

  return bumpOrder;
}
