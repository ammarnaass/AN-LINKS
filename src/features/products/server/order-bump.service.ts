import type { DigitalProduct, Prisma } from "@prisma/client";
import { resolveDigitalDeliveryUrl } from "./digital-vault.service";
import { incrementProductSalesAtomicTx } from "./atomic-commerce-guards.helper";
import { resolveCapturedGatewayTxId } from "@/features/payments/server";
import type { OutOfStockBumpItem } from "@/shared/types/commerce.types";

export type { ResolvedBumpResult, CreateBumpOrderTxInput } from "./order-bump-create.helper";
export { resolveOrderBumpForCheckout, createChildBumpOrderTx } from "./order-bump-create.helper";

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
