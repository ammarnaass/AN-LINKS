import { prisma } from "@/shared/db";
import { confirmPendingBookingAtomic } from "@/features/appointments";
import {
  createEntitlementToken,
  resolveMediaEntitlementSecret,
} from "@/features/bio/services/gated-media.service";
import { runPaidOrderSideEffects } from "@/features/products/server/checkout-fulfillment.service";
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
  if (existing.status === "REFUNDED") {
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

  const { updated, totalGrossAmount, capturedBumpsCount, skippedDuplicate } = await prisma.$transaction(async (tx) => {
    const deliveryUrl = resolveDigitalDeliveryUrl({
      productId: existing.productId,
      buyerEmail: existing.buyerEmail,
      productType: existing.product.productType,
      vaultAssetKey: existing.product.vaultAssetKey,
      fileUrl: existing.product.fileUrl,
    });

    if (typeof (tx.digitalOrder as unknown as { updateMany?: unknown }).updateMany === "function") {
      const claim = await tx.digitalOrder.updateMany({
        where: { id: existing.id, status: { notIn: ["PAID", "REFUNDED"] } },
        data: { status: "PAID", deliveryUrl, ...paymentTxPatch },
      });
      if (claim.count === 0) {
        return {
          updated: existing,
          totalGrossAmount: existing.amount,
          capturedBumpsCount: 0,
          skippedDuplicate: true,
        };
      }
    }

    const order = await tx.digitalOrder.update({
      where: { id: existing.id },
      data: { status: "PAID", deliveryUrl, ...paymentTxPatch },
    });
    await incrementProductSalesAtomicTx({ tx, productId: existing.productId, stockLimit: existing.product?.stockLimit });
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

    let sumGross = order.amount;
    let bumpsCount = 0;
    if (typeof tx.digitalOrder?.findMany === "function") {
      const childBumps = await tx.digitalOrder.findMany({
        where: { parentOrderId: existing.id, status: "PENDING" },
        include: { product: true },
      });
      if (Array.isArray(childBumps)) {
        for (const bump of childBumps) {
          bumpsCount += 1;
          sumGross = Math.round((sumGross + bump.amount) * 100) / 100;
          const bumpNet = typeof bump.creatorNetAmount === "number" ? bump.creatorNetAmount : bump.amount;
          const resolvedBumpTx = resolveCapturedGatewayTxId({
            existingTxId: bump.gatewayTxId,
            clientReferenceId: bump.clientReferenceId,
            resolvedPaymentId: expected?.resolvedPaymentId,
          });
          await tx.digitalOrder.update({
            where: { id: bump.id },
            data: {
              status: "PAID",
              ...(resolvedBumpTx ? { gatewayTxId: resolvedBumpTx } : {}),
              deliveryUrl: bump.product
                ? resolveDigitalDeliveryUrl({
                    productId: bump.productId,
                    buyerEmail: bump.buyerEmail,
                    productType: bump.product.productType,
                    vaultAssetKey: bump.product.vaultAssetKey,
                    fileUrl: bump.product.fileUrl,
                  })
                : null,
            },
          });
          await incrementProductSalesAtomicTx({ tx, productId: bump.productId, stockLimit: bump.product?.stockLimit });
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
      }
    }

    return { updated: order, totalGrossAmount: sumGross, capturedBumpsCount: bumpsCount, skippedDuplicate: false };
  });

  if (skippedDuplicate) return { alreadyPaid: true, order: existing, entitlementToken: null };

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

  const { coursePortalUrl } = await runPaidOrderSideEffects({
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
  });

  if (coursePortalUrl) {
    await prisma.digitalOrder.update({
      where: { id: updated.id },
      data: { deliveryUrl: coursePortalUrl },
    }).catch(() => { });
  }

  return { alreadyPaid: false, order: updated, entitlementToken };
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
