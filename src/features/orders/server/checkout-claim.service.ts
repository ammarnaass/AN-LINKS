import crypto from "crypto";
import { prisma } from "@/shared/db";
import { resolveMediaEntitlementSecret } from "@/features/bio/server";
import { PAID_ORDER_STATUSES, PAID_ORDER_STATUS_SET } from "@/shared/lib/revenue-aggregation";
import { fulfillDigitalOrderItem } from "@/features/products/server";

export interface CheckoutClaimResult {
  status: number;
  body: Record<string, unknown>;
}

/** Verify HMAC claim cookie binding buyer browser session to a transaction reference. */
export function verifyClaimCookie(cookieVal: string | undefined, ref: string): boolean {
  if (!cookieVal || !ref) return false;
  const secret = resolveMediaEntitlementSecret();
  const expected = crypto.createHmac("sha256", secret).update(`claim:${ref}`).digest("hex");
  const a = Buffer.from(cookieVal);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Resolve paid booking or digital order + order bumps for checkout return verification. */
export async function claimCheckoutOutcome(params: {
  username: string;
  ref: string;
  kind: "booking" | "order";
  email: string;
  cookieMatch: boolean;
  copy: Record<string, string>;
}): Promise<CheckoutClaimResult> {
  const { username, ref, kind, email, cookieMatch, copy } = params;

  const creator = await prisma.user.findUnique({
    where: { username: username.toLowerCase().trim() },
    select: { id: true },
  });
  if (!creator) {
    return { status: 404, body: { success: false, error: copy.accountMissing } };
  }

  if (kind === "booking") {
    return claimBookingOutcome({ creatorId: creator.id, ref, email, cookieMatch, copy });
  }
  return claimOrderOutcome({ creatorId: creator.id, ref, email, cookieMatch, copy });
}

async function claimBookingOutcome(params: {
  creatorId: string;
  ref: string;
  email: string;
  cookieMatch: boolean;
  copy: Record<string, string>;
}): Promise<CheckoutClaimResult> {
  const { creatorId, ref, email, cookieMatch, copy } = params;
  const booking = await prisma.appointmentBooking.findFirst({
    where: { creatorId, OR: [{ clientReferenceId: ref }, { paymentId: ref }, { id: ref }] },
    include: { service: true },
  });
  if (!booking) return { status: 404, body: { success: false, error: copy.bookingNotFound } };
  if (!cookieMatch && (!email || booking.clientEmail.toLowerCase() !== email)) {
    return { status: 403, body: { success: false, error: copy.bookingOwnershipErr } };
  }
  if (booking.status === "PENDING_PAYMENT") {
    return { status: 200, body: { success: true, pending: true, status: booking.status } };
  }
  if (booking.status === "EXPIRED" || booking.status === "CANCELLED") {
    return { status: 200, body: { success: false, pending: false, expiredOrCancelled: true, status: booking.status } };
  }
  return {
    status: 200,
    body: {
      success: true,
      pending: false,
      booking: {
        id: booking.id,
        clientName: booking.clientName,
        startTime: booking.startTime,
        endTime: booking.endTime,
        status: booking.status,
        amountPaid: booking.amountPaid,
        currency: booking.service.currency,
        meetingType: booking.service.meetingType,
        meetingLocation: booking.service.meetingLocation,
        meetingUrl: booking.meetingUrl,
      },
    },
  };
}

async function claimOrderOutcome(params: {
  creatorId: string;
  ref: string;
  email: string;
  cookieMatch: boolean;
  copy: Record<string, string>;
}): Promise<CheckoutClaimResult> {
  const { creatorId, ref, email, cookieMatch, copy } = params;
  const order = await prisma.digitalOrder.findFirst({
    where: {
      creatorId,
      OR: [{ clientReferenceId: ref }, { id: ref }, { AND: [{ gatewayTxId: ref }, { parentOrderId: null }] }],
    },
    include: { product: true },
  });
  if (!order) return { status: 404, body: { success: false, error: copy.orderNotFound } };
  if (!cookieMatch && (!email || order.buyerEmail.toLowerCase() !== email)) {
    return { status: 403, body: { success: false, error: copy.orderOwnershipErr } };
  }
  if (!PAID_ORDER_STATUS_SET.has(order.status)) {
    return { status: 200, body: { success: true, pending: true, status: order.status } };
  }

  const isGated = order.product.productType === "LOCKED_MEDIA";
  const mainAccess = await fulfillDigitalOrderItem({
    orderId: order.id,
    creatorId: order.creatorId,
    productId: order.productId,
    productTitle: order.product.title,
    productType: order.product.productType,
    bundleProductIds: order.product.bundleProductIds,
    buyerEmail: order.buyerEmail,
    vaultAssetKey: order.product.vaultAssetKey,
    fileUrl: order.product.fileUrl,
    existingDeliveryUrl: order.deliveryUrl,
    preserveExistingEnrollment: true,
  });

  const bumpOrders = await prisma.digitalOrder.findMany({
    where: { parentOrderId: order.id, status: { in: [...PAID_ORDER_STATUSES] } },
    include: { product: true },
  });

  const bumpItems = await Promise.all(
    bumpOrders.map(async (b) => {
      const bumpAccess = await fulfillDigitalOrderItem({
        orderId: b.id,
        creatorId: b.creatorId,
        productId: b.productId,
        productTitle: b.product.title,
        productType: b.product.productType,
        bundleProductIds: b.product.bundleProductIds,
        buyerEmail: order.buyerEmail,
        vaultAssetKey: b.product.vaultAssetKey,
        fileUrl: b.product.fileUrl,
        existingDeliveryUrl: b.deliveryUrl,
        preserveExistingEnrollment: true,
      });
      return {
        orderId: b.id,
        productId: b.productId,
        productTitle: b.product.title,
        productType: b.product.productType,
        deliveryUrl: bumpAccess.deliveryUrl,
        entitlementToken: bumpAccess.entitlementToken,
        bundleDeliverables: bumpAccess.bundleDeliverables,
        amount: b.amount,
        isOrderBump: true,
      };
    })
  );

  return {
    status: 200,
    body: {
      success: true,
      pending: false,
      productId: order.productId,
      productType: order.product.productType,
      entitlementToken: mainAccess.entitlementToken,
      bundleDeliverables: mainAccess.bundleDeliverables,
      deliveryUrl: isGated ? null : mainAccess.deliveryUrl,
      hasBumpItems: bumpItems.length > 0,
      bumpItems,
      message: isGated ? copy.unlockMediaOk : copy.checkoutPaidOk,
    },
  };
}
