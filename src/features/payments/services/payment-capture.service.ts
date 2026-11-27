import { prisma } from "@/shared/db";
import { confirmPendingBookingAtomic } from "@/features/appointments";
import { enqueueWebhookEvent } from "@/features/webhooks";
import {
  createEntitlementToken,
  resolveMediaEntitlementSecret,
} from "@/features/bio/services/gated-media.service";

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

  const updated = await prisma.$transaction(async (tx) => {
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
    return order;
  });

  const isGated = existing.product.productType === "LOCKED_MEDIA";
  const entitlementToken = isGated
    ? createEntitlementToken(existing.productId, existing.buyerEmail, resolveMediaEntitlementSecret())
    : null;

  void enqueueWebhookEvent({
    creatorId: updated.creatorId,
    event: "order.completed",
    payload: {
      orderId: updated.id,
      productId: updated.productId,
      productTitle: existing.product.title,
      productType: existing.product.productType,
      buyerEmail: updated.buyerEmail,
      amount: updated.amount,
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

  return null;
}
