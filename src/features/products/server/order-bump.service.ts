import { prisma } from "@/shared/db";
import { DigitalProduct, DigitalOrder, Prisma } from "@prisma/client";
import { resolveDigitalDeliveryUrl } from "./digital-vault.service";
import { incrementProductSalesAtomicTx } from "./atomic-commerce-guards.helper";
import { resolveCapturedGatewayTxId } from "@/features/payments/services/psp-webhook-parsers.service";
import type { OutOfStockBumpItem } from "@/features/orders/server/order-refund.service";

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
  if (!includeBump || !mainProduct.isOrderBumpActive || !mainProduct.orderBumpProductId) {
    return { hasBump: false, bumpProduct: null, bumpPrice: 0, totalAmount: mainProduct.price };
  }
  const bumpProduct = await prisma.digitalProduct.findFirst({
    where: { id: mainProduct.orderBumpProductId, creatorId: mainProduct.creatorId, isActive: true },
  });
  if (!bumpProduct) {
    return { hasBump: false, bumpProduct: null, bumpPrice: 0, totalAmount: mainProduct.price };
  }
  const mainCurrency = (mainProduct.currency || "SAR").toUpperCase();
  const bumpCurrency = (bumpProduct.currency || "SAR").toUpperCase();
  if (bumpCurrency !== mainCurrency) throw new Error("CURRENCY_MISMATCH");

  const bumpPrice = mainProduct.bumpPrice ?? bumpProduct.price;
  const totalAmount = Math.round((mainProduct.price + bumpPrice) * 100) / 100;
  return { hasBump: true, bumpProduct, bumpPrice, totalAmount };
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
  gatewayFeePercentage?: number;
  gatewayFeeFixed?: number;
  isPendingLive: boolean;
}

export async function createChildBumpOrderTx(input: CreateBumpOrderTxInput): Promise<DigitalOrder> {
  const { tx, bumpProduct, parentOrderId, buyerEmail, bumpPrice, gatewayCode, gatewayTxId, clientReferenceId, isSandbox, platformCommissionRate, gatewayFeePercentage = 0, gatewayFeeFixed = 0, isPendingLive } = input;
  const pct = Math.max(0, Number(gatewayFeePercentage) || 0);
  const fixed = Math.max(0, Number(gatewayFeeFixed) || 0);
  const bumpCommission = isSandbox ? 0 : Math.round(bumpPrice * (platformCommissionRate / 100) * 100) / 100;
  const bumpGatewayFee = isSandbox ? 0 : Math.round(((bumpPrice * pct) / 100 + fixed) * 100) / 100;
  const bumpNetAmount = isSandbox ? 0 : Math.max(0, Math.round((bumpPrice - bumpCommission - bumpGatewayFee) * 100) / 100);
  const deliveryUrl = isPendingLive
    ? null
    : resolveDigitalDeliveryUrl({ productId: bumpProduct.id, buyerEmail, productType: bumpProduct.productType, vaultAssetKey: bumpProduct.vaultAssetKey, fileUrl: bumpProduct.fileUrl });
  const bumpOrder = await tx.digitalOrder.create({
    data: {
      productId: bumpProduct.id, creatorId: bumpProduct.creatorId, buyerEmail, amount: bumpPrice, currency: bumpProduct.currency,
      status: isPendingLive ? "PENDING" : "PAID", gatewayCode, gatewayTxId, clientReferenceId: `${clientReferenceId}_bump`,
      isSandbox, platformCommissionRate, gatewayFeeAmount: bumpGatewayFee, creatorNetAmount: bumpNetAmount,
      deliveryUrl, isOrderBump: true, parentOrderId, bumpReferenceId: clientReferenceId,
    },
  });
  if (!isPendingLive) {
    if (!isSandbox) await incrementProductSalesAtomicTx({ tx, productId: bumpProduct.id, stockLimit: bumpProduct.stockLimit });
    if (typeof tx.creatorLedgerEntry?.upsert === "function" && !isSandbox && bumpNetAmount > 0) {
      await tx.creatorLedgerEntry.upsert({
        where: { idempotencyKey: `order_bump:${bumpOrder.id}` },
        update: {},
        create: { userId: bumpProduct.creatorId, type: "CREDIT", sourceType: "DIGITAL_ORDER", sourceId: bumpOrder.id, amount: bumpNetAmount, currency: bumpProduct.currency, description: `عرض إضافي (Order Bump): ${bumpProduct.title}`, idempotencyKey: `order_bump:${bumpOrder.id}` },
      });
    }
  }
  return bumpOrder;
}

export interface CapturedBumpRecord {
  id: string;
  productId: string;
  creatorId: string;
  buyerEmail: string;
  deliveryUrl: string | null;
  product: DigitalProduct | null;
}

/** Captures pending child bump orders during webhook settlement while isolating late stock exhaustion. */
export async function capturePendingChildBumpsTx(params: {
  tx: Prisma.TransactionClient;
  parentOrder: { id: string; gatewayCode?: string | null; gatewayTxId?: string | null; clientReferenceId?: string | null };
  resolvedParentTx: string | null;
  resolvedPaymentId?: string | null;
}): Promise<{
  bumpsCount: number;
  bumpGrossTotal: number;
  capturedBumps: CapturedBumpRecord[];
  outOfStockBumps: OutOfStockBumpItem[];
}> {
  const { tx, parentOrder, resolvedParentTx, resolvedPaymentId } = params;
  const outOfStockBumps: OutOfStockBumpItem[] = [];
  const capturedBumps: CapturedBumpRecord[] = [];
  if (typeof tx.digitalOrder?.findMany !== "function") {
    return { bumpsCount: 0, bumpGrossTotal: 0, capturedBumps, outOfStockBumps };
  }
  const childBumps = await tx.digitalOrder.findMany({
    where: { parentOrderId: parentOrder.id, status: "PENDING" },
    include: { product: true },
  });
  let bumpsCount = 0;
  let bumpGrossTotal = 0;
  for (const bump of Array.isArray(childBumps) ? childBumps : []) {
    const bumpNet = typeof bump.creatorNetAmount === "number" ? bump.creatorNetAmount : bump.amount;
    const resolvedBumpTx = resolveCapturedGatewayTxId({
      existingTxId: bump.gatewayTxId,
      clientReferenceId: bump.clientReferenceId,
      resolvedPaymentId,
    });
    let inStock = true;
    if (!bump.isSandbox) {
      try {
        await incrementProductSalesAtomicTx({ tx, productId: bump.productId, stockLimit: bump.product?.stockLimit });
      } catch (err) {
        if (err instanceof Error && err.message === "STOCK_EXHAUSTED") inStock = false;
        else throw err;
      }
    }
    if (!inStock) {
      await tx.digitalOrder.update({
        where: { id: bump.id },
        data: { status: "REFUND_PENDING", deliveryUrl: null, ...(resolvedBumpTx ? { gatewayTxId: resolvedBumpTx } : {}) },
      });
      outOfStockBumps.push({
        id: bump.id,
        creatorId: bump.creatorId,
        amount: bump.amount,
        currency: bump.currency,
        isSandbox: bump.isSandbox,
        gatewayCode: bump.gatewayCode || parentOrder.gatewayCode,
        gatewayTxId: resolvedBumpTx || bump.gatewayTxId || resolvedParentTx || parentOrder.gatewayTxId,
        clientReferenceId: bump.clientReferenceId || parentOrder.clientReferenceId,
      });
      continue;
    }
    bumpsCount += 1;
    bumpGrossTotal = Math.round((bumpGrossTotal + bump.amount) * 100) / 100;
    const deliveryUrl = bump.product
      ? resolveDigitalDeliveryUrl({
          productId: bump.productId,
          buyerEmail: bump.buyerEmail,
          productType: bump.product.productType,
          vaultAssetKey: bump.product.vaultAssetKey,
          fileUrl: bump.product.fileUrl,
        })
      : null;
    await tx.digitalOrder.update({
      where: { id: bump.id },
      data: { status: "PAID", ...(resolvedBumpTx ? { gatewayTxId: resolvedBumpTx } : {}), deliveryUrl },
    });
    capturedBumps.push({
      id: bump.id,
      productId: bump.productId,
      creatorId: bump.creatorId,
      buyerEmail: bump.buyerEmail,
      deliveryUrl,
      product: bump.product ?? null,
    });
    if (tx.creatorLedgerEntry?.upsert && !bump.isSandbox && bumpNet > 0) {
      await tx.creatorLedgerEntry.upsert({
        where: { idempotencyKey: `order_bump:${bump.id}` },
        update: {},
        create: {
          userId: bump.creatorId,
          type: "CREDIT",
          sourceType: "DIGITAL_ORDER",
          sourceId: bump.id,
          amount: bumpNet,
          currency: bump.currency,
          description: `عرض إضافي (Order Bump): ${bump.product?.title || bump.productId}`,
          idempotencyKey: `order_bump:${bump.id}`,
        },
      });
    }
  }
  return { bumpsCount, bumpGrossTotal, capturedBumps, outOfStockBumps };
}
