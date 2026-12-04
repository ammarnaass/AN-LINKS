import type { Prisma } from "@prisma/client";
import { prisma } from "@/shared/db";
import { assertProductStockAvailable } from "@/features/scarcity/server/geo-pricing.service";

export const PENDING_RESERVATION_WINDOW_MS = 15 * 60 * 1000;

/** Checks available stock including recent active PENDING orders so concurrent checkouts cannot oversell. */
export async function assertProductStockAvailableWithPending(
  product: { id: string; stockLimit?: number | null; salesCount?: number | null },
  now = new Date()
): Promise<void> {
  assertProductStockAvailable(product);
  if (
    typeof product.stockLimit === "number" &&
    product.stockLimit > 0 &&
    typeof prisma.digitalOrder?.count === "function"
  ) {
    const cutoff = new Date(now.getTime() - PENDING_RESERVATION_WINDOW_MS);
    const activePending = await prisma.digitalOrder.count({
      where: { productId: product.id, status: "PENDING", createdAt: { gte: cutoff } },
    });
    if ((product.salesCount ?? 0) + (Number(activePending) || 0) >= product.stockLimit) {
      throw new Error("STOCK_EXHAUSTED");
    }
  }
}

/** Shared transactional helpers for atomic stock-limit and coupon-cap enforcement. */

export interface AtomicProductStockParams {
  tx: Prisma.TransactionClient;
  productId: string;
  stockLimit?: number | null;
}

/**
 * Atomically increments product `salesCount` while enforcing `stockLimit` when set.
 * Throws `STOCK_EXHAUSTED` if the conditional update claims 0 rows.
 */
export async function incrementProductSalesAtomicTx(
  params: AtomicProductStockParams
): Promise<void> {
  const { tx, productId, stockLimit } = params;

  if (typeof stockLimit === "number" && stockLimit > 0) {
    if (typeof tx.digitalProduct?.updateMany === "function") {
      const claim = await tx.digitalProduct.updateMany({
        where: {
          id: productId,
          OR: [{ stockLimit: null }, { salesCount: { lt: stockLimit } }],
        },
        data: { salesCount: { increment: 1 } },
      });
      if (claim.count === 0) {
        throw new Error("STOCK_EXHAUSTED");
      }
      return;
    }

    if (typeof tx.digitalProduct?.findUnique === "function") {
      const prod = await tx.digitalProduct.findUnique({
        where: { id: productId },
        select: { salesCount: true, stockLimit: true },
      });
      if (prod && typeof prod.stockLimit === "number" && prod.salesCount >= prod.stockLimit) {
        throw new Error("STOCK_EXHAUSTED");
      }
    }
  }

  await tx.digitalProduct.update({
    where: { id: productId },
    data: { salesCount: { increment: 1 } },
  });
}

export interface AtomicCreatorCouponParams {
  tx: Prisma.TransactionClient;
  creatorId: string;
  couponCode: string;
  throwOnExhausted: boolean;
}

/**
 * Atomically increments `CreatorCoupon.usedCount` under `maxUses` when configured.
 * During instant checkout (`throwOnExhausted: true`), throws `COUPON_LIMIT_REACHED` on race loss.
 * During live webhook capture (`throwOnExhausted: false`), caps cleanly without failing an already-paid order.
 */
export async function incrementCreatorCouponAtomicTx(
  params: AtomicCreatorCouponParams
): Promise<void> {
  const { tx, creatorId, couponCode, throwOnExhausted } = params;
  if (!couponCode || !tx.creatorCoupon?.updateMany) return;

  let maxUses: number | null = null;
  if (typeof tx.creatorCoupon?.findFirst === "function") {
    const coupon = await tx.creatorCoupon.findFirst({
      where: { creatorId, code: couponCode },
      select: { maxUses: true, usedCount: true },
    });
    if (coupon && typeof coupon.maxUses === "number") {
      maxUses = coupon.maxUses;
      if (throwOnExhausted && typeof coupon.usedCount === "number" && coupon.usedCount >= coupon.maxUses) {
        throw new Error("COUPON_LIMIT_REACHED");
      }
    }
  }

  const claim = await tx.creatorCoupon.updateMany({
    where: {
      creatorId,
      code: couponCode,
      ...(maxUses !== null ? { OR: [{ maxUses: null }, { usedCount: { lt: maxUses } }] } : {}),
    },
    data: { usedCount: { increment: 1 } },
  });

  if (throwOnExhausted && maxUses !== null && claim?.count === 0) {
    throw new Error("COUPON_LIMIT_REACHED");
  }
}
