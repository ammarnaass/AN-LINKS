import { prisma } from "@/shared/db";
import { confirmPendingBookingAtomic } from "@/features/appointments";
import { enqueueWebhookEvent } from "@/features/webhooks";
import {
  createEntitlementToken,
  resolveMediaEntitlementSecret,
} from "@/features/bio/services/gated-media.service";
import { recordAffiliateConversionIfAttributed } from "@/features/affiliate/server/creator-affiliate.service";
import { notifyNewSale } from "@/features/notifications/server/web-push.service";

export async function captureDigitalOrderByGatewayTxId(gatewayTxId: string) {
  const existing = await prisma.digitalOrder.findFirst({
    where: { OR: [{ gatewayTxId }, { clientReferenceId: gatewayTxId }] },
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

  const netAmount =
    typeof existing.creatorNetAmount === "number"
      ? existing.creatorNetAmount
      : existing.amount;

  const { updated, totalGrossAmount } = await prisma.$transaction(async (tx) => {
    const order = await tx.digitalOrder.update({
      where: { id: existing.id },
      data: {
        status: "PAID",
        deliveryUrl: existing.product.productType === "LOCKED_MEDIA" ? null : existing.product.fileUrl,
      },
    });
    await tx.digitalProduct.update({
      where: { id: existing.productId },
      data: { salesCount: { increment: 1 } },
    });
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
    if (typeof tx.digitalOrder?.findMany === "function") {
      const childBumps = await tx.digitalOrder.findMany({
        where: { parentOrderId: existing.id, status: "PENDING" },
        include: { product: true },
      });
      for (const bump of childBumps) {
        sumGross = Math.round((sumGross + bump.amount) * 100) / 100;
        const bumpNet = typeof bump.creatorNetAmount === "number" ? bump.creatorNetAmount : bump.amount;
        await tx.digitalOrder.update({
          where: { id: bump.id },
          data: {
            status: "PAID",
            deliveryUrl: bump.product?.productType === "LOCKED_MEDIA" ? null : bump.product?.fileUrl || null,
          },
        });
        await tx.digitalProduct.update({
          where: { id: bump.productId },
          data: { salesCount: { increment: 1 } },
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
    }

    return { updated: order, totalGrossAmount: sumGross };
  });

  const isGated = existing.product.productType === "LOCKED_MEDIA";
  const entitlementToken = isGated
    ? createEntitlementToken(existing.productId, existing.buyerEmail, resolveMediaEntitlementSecret())
    : null;

  if (existing.affiliateCode) {
    void recordAffiliateConversionIfAttributed({
      orderId: updated.id,
      creatorId: updated.creatorId,
      grossAmount: totalGrossAmount,
      refCode: existing.affiliateCode,
      buyerEmail: updated.buyerEmail,
    }).catch(() => {});
  }

  void notifyNewSale(updated.creatorId, {
    productTitle: existing.product.title,
    amount: totalGrossAmount,
    orderId: updated.id,
  }).catch(() => {});

  void enqueueWebhookEvent({
    creatorId: updated.creatorId,
    event: "order.completed",
    payload: {
      orderId: updated.id,
      productId: updated.productId,
      productTitle: existing.product.title,
      productType: existing.product.productType,
      buyerEmail: updated.buyerEmail,
      amount: totalGrossAmount,
      currency: updated.currency,
      gatewayCode: updated.gatewayCode,
      isSandbox: updated.isSandbox,
      createdAt: updated.createdAt,
    },
  }).catch((err) => console.error("Webhook order.completed failed:", err));

  return { alreadyPaid: false, order: updated, entitlementToken };
}

export async function captureStoreOrBookingPayment(gatewayTxId: string) {
  const orderCapture = await captureDigitalOrderByGatewayTxId(gatewayTxId);
  if (orderCapture) return { kind: "DIGITAL_ORDER" as const, ...orderCapture };

  const bookingCapture = await confirmPendingBookingAtomic(gatewayTxId);
  if (bookingCapture) return { kind: "APPOINTMENT" as const, ...bookingCapture };

  const nfcOrder = await prisma.nfcCardOrder?.findFirst?.({
    where: { OR: [{ paymentTxId: gatewayTxId }, { id: gatewayTxId }] },
  });
  if (nfcOrder && nfcOrder.status === "PENDING_PAYMENT") {
    const updatedNfc = await prisma.nfcCardOrder.update({
      where: { id: nfcOrder.id },
      data: { status: "PAID_PENDING_PRINT", paidAt: new Date() },
    });
    return { kind: "NFC_ORDER" as const, order: updatedNfc };
  }

  return null;
}
