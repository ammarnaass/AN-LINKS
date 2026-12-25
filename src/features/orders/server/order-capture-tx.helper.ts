import { prisma } from "@/shared/db";
import { resolveDigitalDeliveryUrl } from "@/shared/server";
import {
  capturePendingChildBumpsTx,
  incrementCreatorCouponAtomicTx,
  incrementProductSalesAtomicTx,
} from "@/features/products/server";

export { finalizeCapturedOrderFulfillment } from "./order-capture-fulfill.helper";

/** Compute aggregate expected order total including pending child order bumps. */
export async function computeOrderExpectedTotal(orderId: string, baseAmount: number): Promise<number> {
  if (typeof prisma.digitalOrder?.findMany !== "function") return baseAmount;
  const pendingBumps = await prisma.digitalOrder.findMany({ where: { parentOrderId: orderId, status: "PENDING" } });
  if (!Array.isArray(pendingBumps) || pendingBumps.length === 0) return baseAmount;
  return Math.round((baseAmount + pendingBumps.reduce((sum, b) => sum + b.amount, 0)) * 100) / 100;
}

/** Execute atomic DB claim, sales/coupon increment, ledger credit, and bump capture for a digital order. */
export async function executeDigitalOrderCaptureTx(params: {
  existing: {
    id: string;
    productId: string;
    creatorId: string;
    buyerEmail: string;
    amount: number;
    currency: string;
    creatorNetAmount?: number | null;
    couponCode?: string | null;
    product: { productType: string; title: string; vaultAssetKey: string | null; fileUrl: string | null; stockLimit: number | null };
  };
  resolvedParentTx: string | null;
  resolvedPaymentId?: string | null;
}) {
  const { existing, resolvedParentTx, resolvedPaymentId } = params;
  const netAmount = typeof existing.creatorNetAmount === "number" ? existing.creatorNetAmount : existing.amount;
  const paymentTxPatch = resolvedParentTx ? { gatewayTxId: resolvedParentTx } : {};

  return prisma.$transaction(async (tx) => {
    const deliveryUrl = resolveDigitalDeliveryUrl({
      productId: existing.productId,
      buyerEmail: existing.buyerEmail,
      productType: existing.product.productType,
      vaultAssetKey: existing.product.vaultAssetKey,
      fileUrl: existing.product.fileUrl,
    });

    if (typeof (tx.digitalOrder as unknown as { updateMany?: unknown }).updateMany === "function") {
      const claim = await tx.digitalOrder.updateMany({
        where: { id: existing.id, status: { notIn: ["PAID", "REFUNDED", "REFUND_PENDING"] } },
        data: { status: "PAID", deliveryUrl, ...paymentTxPatch },
      });
      if (claim.count === 0) {
        return {
          updated: existing,
          totalGrossAmount: existing.amount,
          capturedBumpsCount: 0,
          capturedBumps: [],
          outOfStockBumps: [] as Awaited<ReturnType<typeof capturePendingChildBumpsTx>>["outOfStockBumps"],
          skippedDuplicate: true as const,
        };
      }
    }

    const order = await tx.digitalOrder.update({
      where: { id: existing.id },
      data: { status: "PAID", deliveryUrl, ...paymentTxPatch },
    });

    if (!order.isSandbox) {
      await incrementProductSalesAtomicTx({ tx, productId: existing.productId, stockLimit: existing.product?.stockLimit });
    }
    if (order.couponCode) {
      await incrementCreatorCouponAtomicTx({ tx, creatorId: order.creatorId, couponCode: order.couponCode, throwOnExhausted: false });
    }
    if (tx.creatorLedgerEntry?.upsert && !order.isSandbox && netAmount > 0) {
      await tx.creatorLedgerEntry.upsert({
        where: { idempotencyKey: `order:${order.id}` },
        update: {},
        create: {
          userId: order.creatorId,
          type: "CREDIT",
          sourceType: "DIGITAL_ORDER",
          sourceId: order.id,
          amount: netAmount,
          currency: order.currency,
          description: `بيع منتج رقمي: ${existing.product.title}`,
          idempotencyKey: `order:${order.id}`,
        },
      });
    }

    const { bumpsCount, bumpGrossTotal, capturedBumps, outOfStockBumps } = await capturePendingChildBumpsTx({
      tx,
      parentOrder: order,
      resolvedParentTx,
      resolvedPaymentId,
    });
    const totalGrossAmount = Math.round((order.amount + bumpGrossTotal) * 100) / 100;

    return { updated: order, totalGrossAmount, capturedBumpsCount: bumpsCount, capturedBumps, outOfStockBumps, skippedDuplicate: false as const };
  });
}
