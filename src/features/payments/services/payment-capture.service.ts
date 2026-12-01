import { prisma } from "@/shared/db";
import { confirmPendingBookingAtomic } from "@/features/appointments";
import {
  createEntitlementToken,
  resolveMediaEntitlementSecret,
} from "@/features/bio/services/gated-media.service";
import { runPaidOrderSideEffects } from "@/features/products/server/checkout-fulfillment.service";
import { resolveDigitalDeliveryUrl } from "@/features/products/server/digital-vault.service";

export interface CaptureExpectedAmounts {
  paidAmount?: number | null;
  paidCurrency?: string | null;
}

export async function captureDigitalOrderByGatewayTxId(
  gatewayTxId: string,
  expected?: CaptureExpectedAmounts
) {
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

  if (
    expected?.paidCurrency &&
    existing.currency &&
    expected.paidCurrency.toUpperCase() !== existing.currency.toUpperCase()
  ) {
    throw new Error("WEBHOOK_CURRENCY_MISMATCH");
  }
  if (
    typeof expected?.paidAmount === "number" &&
    Number.isFinite(expected.paidAmount) &&
    existing.amount > 0 &&
    expected.paidAmount + 0.05 < existing.amount
  ) {
    throw new Error("WEBHOOK_AMOUNT_UNDERPAID");
  }

  const netAmount =
    typeof existing.creatorNetAmount === "number"
      ? existing.creatorNetAmount
      : existing.amount;

  const { updated, totalGrossAmount, skippedDuplicate } = await prisma.$transaction(async (tx) => {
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
        data: { status: "PAID", deliveryUrl },
      });
      if (claim.count === 0) {
        return { updated: existing, totalGrossAmount: existing.amount, skippedDuplicate: true };
      }
    }

    const order = await tx.digitalOrder.update({
      where: { id: existing.id },
      data: {
        status: "PAID",
        deliveryUrl,
      },
    });
    await tx.digitalProduct.update({
      where: { id: existing.productId },
      data: { salesCount: { increment: 1 } },
    });
    if (order.couponCode && tx.creatorCoupon?.updateMany) {
      await tx.creatorCoupon.updateMany({
        where: { creatorId: order.creatorId, code: order.couponCode },
        data: { usedCount: { increment: 1 } },
      });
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

    return { updated: order, totalGrossAmount: sumGross, skippedDuplicate: false };
  });

  if (skippedDuplicate) {
    return { alreadyPaid: true, order: existing, entitlementToken: null };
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

  const { coursePortalUrl } = await runPaidOrderSideEffects({
    orderId: updated.id,
    createdAt: updated.createdAt,
    creatorId: updated.creatorId,
    whatsappEnabled: Boolean(creatorProfile?.whatsappAlertsEnabled),
    productId: updated.productId,
    productTitle: existing.product.title,
    productType: existing.product.productType,
    buyerEmail: updated.buyerEmail,
    buyerPhone: updated.buyerPhone,
    amount: totalGrossAmount,
    currency: updated.currency,
    gatewayCode: updated.gatewayCode || "unknown",
    isSandbox: updated.isSandbox,
    hasOrderBump: false,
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

export async function captureStoreOrBookingPayment(
  gatewayTxId: string,
  expected?: CaptureExpectedAmounts
) {
  const orderCapture = await captureDigitalOrderByGatewayTxId(gatewayTxId, expected);
  if (orderCapture) return { kind: "DIGITAL_ORDER" as const, ...orderCapture };

  const bookingCapture = await confirmPendingBookingAtomic(gatewayTxId);
  if (bookingCapture) return { kind: "APPOINTMENT" as const, ...bookingCapture };

  const nfcOrder = await prisma.nfcCardOrder?.findFirst?.({
    where: { OR: [{ paymentTxId: gatewayTxId }, { id: gatewayTxId }] },
  });
  if (nfcOrder && nfcOrder.status === "PENDING_PAYMENT") {
    if (
      expected?.paidCurrency &&
      nfcOrder.currency &&
      expected.paidCurrency.toUpperCase() !== nfcOrder.currency.toUpperCase()
    ) {
      throw new Error("WEBHOOK_CURRENCY_MISMATCH");
    }
    if (
      typeof expected?.paidAmount === "number" &&
      Number.isFinite(expected.paidAmount) &&
      nfcOrder.amountTotal > 0 &&
      expected.paidAmount + 0.05 < nfcOrder.amountTotal
    ) {
      throw new Error("WEBHOOK_AMOUNT_UNDERPAID");
    }
    if (typeof (prisma.nfcCardOrder as unknown as { updateMany?: unknown })?.updateMany === "function") {
      const claimed = await prisma.nfcCardOrder.updateMany({
        where: { id: nfcOrder.id, status: "PENDING_PAYMENT" },
        data: { status: "PAID_PENDING_PRINT", paidAt: new Date() },
      });
      if (claimed.count === 0) {
        return { kind: "NFC_ORDER" as const, alreadyPaid: true, order: nfcOrder };
      }
      const updatedNfc = await prisma.nfcCardOrder.findUnique({ where: { id: nfcOrder.id } });
      await recordNfcFinancialInvoice(updatedNfc ?? nfcOrder, gatewayTxId).catch(() => {});
      return { kind: "NFC_ORDER" as const, order: updatedNfc ?? nfcOrder };
    }
    const updatedNfc = await prisma.nfcCardOrder.update({
      where: { id: nfcOrder.id },
      data: { status: "PAID_PENDING_PRINT", paidAt: new Date() },
    });
    await recordNfcFinancialInvoice(updatedNfc, gatewayTxId).catch(() => {});
    return { kind: "NFC_ORDER" as const, order: updatedNfc };
  }

  return null;
}

async function recordNfcFinancialInvoice(
  nfcOrder: { id: string; userId: string; amountTotal: number; currency: string; paymentTxId: string | null },
  gatewayTxId: string
) {
  if (!prisma.financialInvoice?.upsert || nfcOrder.amountTotal <= 0) return;
  const subtotal = Math.round((nfcOrder.amountTotal / 1.15) * 100) / 100;
  const tax = Math.round((nfcOrder.amountTotal - subtotal) * 100) / 100;
  await prisma.financialInvoice.upsert({
    where: { clientReferenceId: `nfc:${nfcOrder.id}` },
    update: { status: "PAID", paidAt: new Date() },
    create: {
      invoiceNumber: `INV-NFC-${nfcOrder.id.slice(-8).toUpperCase()}`,
      userId: nfcOrder.userId,
      amountSubtotal: subtotal,
      vatRate: 0.15,
      taxAmount: tax,
      amountTotal: nfcOrder.amountTotal,
      currency: nfcOrder.currency || "SAR",
      gatewayCode: "psp",
      gatewayTxId: nfcOrder.paymentTxId || gatewayTxId,
      clientReferenceId: `nfc:${nfcOrder.id}`,
      status: "PAID",
      paidAt: new Date(),
    },
  });
}
