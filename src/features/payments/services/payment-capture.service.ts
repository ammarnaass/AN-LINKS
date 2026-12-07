import { prisma } from "@/shared/db";
import { confirmPendingBookingAtomic } from "@/features/appointments/server";
import {
  createEntitlementToken,
  resolveMediaEntitlementSecret,
} from "@/features/bio/services/gated-media.service";
import { runPaidOrderSideEffects } from "@/features/products/server/checkout-fulfillment.service";
import { resolvePrimaryCoursePortalUrl } from "@/features/products/server/order-access-email.helper";
import { resolveDigitalDeliveryUrl } from "@/features/products/server/digital-vault.service";
import {
  incrementCreatorCouponAtomicTx,
  incrementProductSalesAtomicTx,
} from "@/features/products/server/atomic-commerce-guards.helper";
import {
  assertExpectedPayment,
  captureNfcCardOrder,
  type CaptureExpectedAmounts,
} from "./nfc-capture.helper";
import { resolveCapturedGatewayTxId } from "./psp-webhook-parsers.service";
import { capturePendingChildBumpsTx } from "@/features/products/server/order-bump.service";
import { fulfillDigitalOrderItem } from "@/features/products/server/order-fulfillment.helper";
import { processOutOfStockBumpRefunds } from "@/features/orders/server/order-refund.service";
import { handleParentOrderStockExhaustedRefund } from "./order-stock-refund.helper";

export type { CaptureExpectedAmounts };

/** Captures a pending digital order (and its pending child order bumps) by gateway transaction ID. */
export async function captureDigitalOrderByGatewayTxId(
  gatewayTxId: string,
  expected?: CaptureExpectedAmounts
) {
  const existing = await prisma.digitalOrder.findFirst({
    where: {
      parentOrderId: null,
      OR: [{ gatewayTxId }, { clientReferenceId: gatewayTxId }],
    },
    include: { product: true },
  });
  if (!existing) return null;
  if (existing.status === "PAID") {
    const entitlementToken =
      existing.product.productType === "LOCKED_MEDIA"
        ? createEntitlementToken(existing.productId, existing.buyerEmail, resolveMediaEntitlementSecret())
        : null;
    return { alreadyPaid: true, order: existing, entitlementToken };
  }
  if (existing.status === "REFUNDED" || existing.status === "REFUND_PENDING") {
    return { alreadyClosed: true, order: existing };
  }

  let expectedTotal = existing.amount;
  if (typeof prisma.digitalOrder?.findMany === "function") {
    const pendingBumps = await prisma.digitalOrder.findMany({
      where: { parentOrderId: existing.id, status: "PENDING" },
    });
    if (Array.isArray(pendingBumps) && pendingBumps.length > 0) {
      expectedTotal =
        Math.round((existing.amount + pendingBumps.reduce((sum, b) => sum + b.amount, 0)) * 100) / 100;
    }
  }
  assertExpectedPayment(expectedTotal, existing.currency, expected);

  const netAmount = typeof existing.creatorNetAmount === "number" ? existing.creatorNetAmount : existing.amount;
  const resolvedParentTx = resolveCapturedGatewayTxId({
    existingTxId: existing.gatewayTxId,
    clientReferenceId: existing.clientReferenceId,
    resolvedPaymentId: expected?.resolvedPaymentId,
  });
  const paymentTxPatch = resolvedParentTx ? { gatewayTxId: resolvedParentTx } : {};

  let txResult;
  try {
    txResult = await prisma.$transaction(async (tx) => {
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
          skippedDuplicate: true,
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

    const { bumpsCount, bumpGrossTotal, capturedBumps: capturedList, outOfStockBumps: outOfStockList } = await capturePendingChildBumpsTx({
      tx,
      parentOrder: order,
      resolvedParentTx,
      resolvedPaymentId: expected?.resolvedPaymentId,
    });
    const sumGross = Math.round((order.amount + bumpGrossTotal) * 100) / 100;

    return { updated: order, totalGrossAmount: sumGross, capturedBumpsCount: bumpsCount, capturedBumps: capturedList, outOfStockBumps: outOfStockList, skippedDuplicate: false };
    });
  } catch (err) {
    if (err instanceof Error && err.message === "STOCK_EXHAUSTED") {
      return handleParentOrderStockExhaustedRefund({
        order: existing,
        totalGrossAmount: expectedTotal,
        resolvedParentTx,
        expected,
      });
    }
    throw err;
  }

  const { updated, totalGrossAmount, capturedBumpsCount, capturedBumps, outOfStockBumps, skippedDuplicate } = txResult;

  if (skippedDuplicate) return { alreadyPaid: true, order: existing, entitlementToken: null };
  if (outOfStockBumps.length > 0) {
    await processOutOfStockBumpRefunds(outOfStockBumps).catch((err) =>
      console.error("Out-of-stock bump refund error:", err)
    );
  }

  const isGated = existing.product.productType === "LOCKED_MEDIA";
  const entitlementToken = isGated
    ? createEntitlementToken(existing.productId, existing.buyerEmail, resolveMediaEntitlementSecret())
    : null;

  const creatorProfile = updated.buyerPhone
    ? await prisma.profile?.findUnique?.({
      where: { userId: updated.creatorId },
      select: { whatsappAlertsEnabled: true },
    }).catch(() => null)
    : null;

  const { coursePortalUrl, bundleDeliverables } = await runPaidOrderSideEffects({
    orderId: updated.id,
    createdAt: updated.createdAt,
    creatorId: updated.creatorId,
    whatsappEnabled: Boolean(creatorProfile?.whatsappAlertsEnabled),
    productId: updated.productId,
    productTitle: existing.product.title,
    productType: existing.product.productType,
    bundleProductIds: existing.product.bundleProductIds,
    buyerEmail: updated.buyerEmail,
    buyerPhone: updated.buyerPhone,
    amount: totalGrossAmount,
    currency: updated.currency,
    gatewayCode: updated.gatewayCode || "unknown",
    isSandbox: updated.isSandbox,
    hasOrderBump: capturedBumpsCount > 0,
    affiliateCode: existing.affiliateCode,
    deliveryUrl: updated.deliveryUrl,
    locale: (updated as { preferredLocale?: string | null }).preferredLocale ?? (existing as { preferredLocale?: string | null }).preferredLocale,
  });

  const persistedDeliveryUrl = resolvePrimaryCoursePortalUrl(coursePortalUrl, bundleDeliverables);
  if (persistedDeliveryUrl && typeof prisma.digitalOrder?.update === "function") {
    await prisma.digitalOrder.update({
      where: { id: updated.id },
      data: { deliveryUrl: persistedDeliveryUrl },
    }).catch(() => { });
  }

  for (const bump of capturedBumps) {
    if (!bump.product) continue;
    await fulfillDigitalOrderItem({
      orderId: bump.id,
      creatorId: bump.creatorId,
      productId: bump.productId,
      productTitle: bump.product.title,
      productType: bump.product.productType,
      bundleProductIds: bump.product.bundleProductIds,
      buyerEmail: bump.buyerEmail || updated.buyerEmail,
      vaultAssetKey: bump.product.vaultAssetKey,
      fileUrl: bump.product.fileUrl,
      existingDeliveryUrl: bump.deliveryUrl,
    });
  }

  return { alreadyPaid: false, order: updated, entitlementToken, bundleDeliverables };
}

/** Captures a digital store order, appointment booking, or NFC card order by gateway transaction ID. */
export async function captureStoreOrBookingPayment(
  gatewayTxId: string,
  expected?: CaptureExpectedAmounts
) {
  const orderCapture = await captureDigitalOrderByGatewayTxId(gatewayTxId, expected);
  if (orderCapture) return { kind: "DIGITAL_ORDER" as const, ...orderCapture };

  const bookingCapture = await confirmPendingBookingAtomic(gatewayTxId, expected);
  if (bookingCapture) return { kind: "APPOINTMENT" as const, ...bookingCapture };

  return captureNfcCardOrder(gatewayTxId, expected);
}
