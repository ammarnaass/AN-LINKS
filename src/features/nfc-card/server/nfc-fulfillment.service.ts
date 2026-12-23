import { Prisma } from "@prisma/client";
import { prisma } from "@/shared/db";
import { dispatchNfcOrderStatusEmail } from "./nfc-status-email.helper";
import { nfcOrderError } from "./nfc-error-messages";
import type { NfcCardConfigDTO } from "../types/nfc.types";
import type {
  CreateNfcOrderInput,
  NfcDesignSnapshot,
  NfcOrderDTO,
  NfcOrderQuote,
  NfcOrderStatus,
} from "../types/nfc-orders.types";
import { getOrCreateUserNfcCard } from "./nfc-card.service";
import { computeNfcOrderQuote, resolveProgrammedUrl } from "./nfc-pricing.service";
import {
  buildNfcDesignSnapshot, formatNfcOrderDTO, resolveCarrierInfo, resolveCountryCode, VALID_NFC_ORDER_STATUSES,
} from "./nfc-fulfillment.helper";

export {
  ALLOWED_NFC_SHIPPING_COUNTRIES, BASE_CARD_PRICE, buildNfcDesignSnapshot, CARRIER_OPTIONS,
  formatNfcOrderDTO, generateTrackingNumber, isValidCarrierCode, isValidCountryCode,
  resolveCarrierInfo, resolveCountryCode, VALID_NFC_ORDER_STATUSES,
} from "./nfc-fulfillment.helper";

const ALLOWED_FORWARD_TRANSITIONS: Partial<Record<NfcOrderStatus, Set<NfcOrderStatus>>> = {
  PAID_PENDING_PRINT: new Set(["PRINTED"]),
  PRINTED: new Set(["IN_TRANSIT"]),
  IN_TRANSIT: new Set(["DELIVERED"]),
};

export async function createNfcCardOrder(
  userId: string,
  input: CreateNfcOrderInput,
  precomputed?: { cardDto?: NfcCardConfigDTO; quote?: NfcOrderQuote }
): Promise<NfcOrderDTO> {
  let cardDto = precomputed?.cardDto;
  if (!cardDto) {
    try {
      cardDto = await getOrCreateUserNfcCard(userId);
    } catch {
      cardDto = undefined;
    }
  }

  const quote =
    precomputed?.quote ??
    (await computeNfcOrderQuote({
      material: cardDto?.material,
      quantity: input.quantity,
      country: input.country,
      carrier: input.carrier,
      couponCode: input.couponCode,
      requestedCurrency: input.currency,
      userId,
    }));

  const carrier = resolveCarrierInfo(input.carrier || quote.carrier);
  const country = resolveCountryCode(input.country || quote.country);
  const resolvedCardId = input.cardId || cardDto?.id || null;
  const designSnapshot: NfcDesignSnapshot | null = cardDto ? buildNfcDesignSnapshot(cardDto) : null;
  const programmedUrl = cardDto ? resolveProgrammedUrl(cardDto) : null;

  const order = await prisma.$transaction(async (tx) => {
    if (quote.couponCode) {
      await tx.promotionCoupon.updateMany({
        where: {
          code: quote.couponCode,
          isActive: true,
          OR: [{ maxUses: null }, { usedCount: { lt: 1000000 } }],
        },
        data: { usedCount: { increment: 1 } },
      });
    }
    return tx.nfcCardOrder.create({
      data: {
        userId,
        cardId: resolvedCardId,
        designSnapshot: designSnapshot ? (designSnapshot as unknown as Prisma.InputJsonValue) : undefined,
        programmedUrl,
        idempotencyKey: input.idempotencyKey || null,
        isSandbox: true,
        recipientName: input.recipientName.trim().slice(0, 100),
        phoneNumber: input.phoneNumber.trim().slice(0, 30),
        country,
        city: input.city.trim().slice(0, 60),
        district: input.district?.trim().slice(0, 60) || null,
        streetAddress: input.streetAddress.trim().slice(0, 200),
        postalCode: input.postalCode?.trim().slice(0, 20) || null,
        orderNotes: input.orderNotes?.trim().slice(0, 400) || null,
        carrier: carrier.code,
        status: "PAID_PENDING_PRINT",
        quantity: quote.quantity,
        unitPrice: quote.unitPrice,
        discountAmount: quote.discountAmount,
        couponCode: quote.couponCode,
        amountTotal: quote.totalAmount,
        shippingCost: quote.shippingCost,
        currency: quote.currency,
        presentmentCurrency: quote.currency,
        presentmentAmount: quote.totalAmount,
        paidAt: new Date(),
      },
    });
  });

  return formatNfcOrderDTO(order);
}

export async function getUserNfcOrders(userId: string): Promise<NfcOrderDTO[]> {
  const orders = await prisma.nfcCardOrder.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });
  return orders.map(formatNfcOrderDTO);
}

export async function cancelPendingNfcOrderByUser(userId: string, orderId: string): Promise<NfcOrderDTO> {
  const existing = await prisma.nfcCardOrder.findFirst({ where: { id: orderId, userId } });
  if (!existing) throw nfcOrderError("NOT_FOUND");
  if (existing.status !== "PENDING_PAYMENT") throw nfcOrderError("CANCEL_NON_PENDING");

  const claimed =
    typeof (prisma.nfcCardOrder as unknown as { updateMany?: unknown })?.updateMany === "function"
      ? await prisma.nfcCardOrder.updateMany({
          where: { id: existing.id, userId, status: "PENDING_PAYMENT" },
          data: { status: "CANCELLED" },
        })
      : undefined;
  if (claimed !== undefined) {
    if (claimed.count === 0) throw nfcOrderError("CONCURRENT_CONFLICT");
    return formatNfcOrderDTO({ ...existing, status: "CANCELLED" });
  }
  const updated = await prisma.nfcCardOrder.update({ where: { id: existing.id }, data: { status: "CANCELLED" } });
  return formatNfcOrderDTO(updated);
}

export async function listAdminNfcOrders(statusFilter?: string, page = 1, limit = 50) {
  const normalized = statusFilter ? statusFilter.trim().toUpperCase() : "ALL";
  if (normalized && normalized !== "ALL" && !VALID_NFC_ORDER_STATUSES.has(normalized as NfcOrderStatus)) {
    throw nfcOrderError("INVALID_STATUS_FILTER");
  }
  const where = normalized && normalized !== "ALL" ? { status: normalized as NfcOrderStatus } : {};
  const safeLimit = Math.min(Math.max(1, Math.floor(limit || 50)), 100);
  const safePage = Math.max(1, Math.floor(page || 1));

  const [rows, total] = await Promise.all([
    prisma.nfcCardOrder.findMany({
      where,
      include: { user: { select: { id: true, username: true, email: true } } },
      orderBy: { createdAt: "desc" },
      take: safeLimit,
      skip: (safePage - 1) * safeLimit,
    }),
    prisma.nfcCardOrder.count({ where }),
  ]);

  return {
    orders: rows.map((row) => ({
      ...formatNfcOrderDTO(row),
      username: row.user?.username || "",
      userEmail: row.user?.email || "",
    })),
    total,
    page: safePage,
    limit: safeLimit,
  };
}

export async function updateNfcOrderStatusByAdmin(
  orderId: string,
  data: { status?: NfcOrderStatus; trackingNumber?: string | null; trackingUrl?: string | null }
): Promise<NfcOrderDTO> {
  const existing = await prisma.nfcCardOrder.findUnique({ where: { id: orderId } });
  if (!existing) throw nfcOrderError("NOT_FOUND");
  if (data.status && !VALID_NFC_ORDER_STATUSES.has(data.status)) throw nfcOrderError("INVALID_STATUS");

  const nextStatus = data.status || existing.status;
  if (nextStatus !== existing.status) {
    if (existing.status === "CANCELLED") throw nfcOrderError("IMMUTABLE_CANCELLED");
    if (existing.status === "REFUNDED" || existing.status === "REFUND_PENDING") throw nfcOrderError("IMMUTABLE_REFUNDED");
    if (nextStatus === "REFUNDED" || nextStatus === "REFUND_PENDING") throw nfcOrderError("REFUND_VIA_FLOW");
    if (existing.status === "DELIVERED") throw nfcOrderError("IMMUTABLE_DELIVERED");
    if (nextStatus === "CANCELLED" && existing.status !== "PENDING_PAYMENT") throw nfcOrderError("CANCEL_PAID_FORBIDDEN");
    if (existing.status === "PENDING_PAYMENT" && nextStatus !== "CANCELLED") throw nfcOrderError("SHIP_UNPAID_FORBIDDEN");
    if (nextStatus === "PENDING_PAYMENT") throw nfcOrderError("REVERT_PENDING_FORBIDDEN");

    const allowedTargets = ALLOWED_FORWARD_TRANSITIONS[existing.status as NfcOrderStatus];
    if (allowedTargets && !allowedTargets.has(nextStatus)) {
      throw nfcOrderError("INVALID_TRANSITION");
    }
  }

  const now = new Date();
  const trackingNumber =
    typeof data.trackingNumber === "string" && data.trackingNumber.trim()
      ? data.trackingNumber.trim().slice(0, 64)
      : existing.trackingNumber;
  const rawTrackingUrl = typeof data.trackingUrl === "string" ? data.trackingUrl.trim() : undefined;
  const trackingUrl =
    rawTrackingUrl !== undefined
      ? /^https?:\/\//i.test(rawTrackingUrl)
        ? rawTrackingUrl.slice(0, 300)
        : null
      : existing.trackingUrl;

  const updateData = {
    status: nextStatus,
    trackingNumber,
    trackingUrl,
    shippedAt: nextStatus === "IN_TRANSIT" && !existing.shippedAt ? now : undefined,
    deliveredAt: nextStatus === "DELIVERED" && !existing.deliveredAt ? now : undefined,
  };

  const claimed =
    typeof (prisma.nfcCardOrder as unknown as { updateMany?: unknown })?.updateMany === "function"
      ? await prisma.nfcCardOrder.updateMany({
          where: { id: orderId, status: existing.status },
          data: updateData,
        })
      : undefined;

  let updated;
  if (claimed !== undefined) {
    if (claimed.count === 0) throw nfcOrderError("CONCURRENT_CONFLICT");
    updated = await prisma.nfcCardOrder.findUnique({
      where: { id: orderId },
      include: { user: { select: { email: true, preferredLocale: true } } },
    });
  } else {
    updated = await prisma.nfcCardOrder.update({ where: { id: orderId }, data: updateData });
  }
  if (!updated) throw nfcOrderError("NOT_FOUND");

  const dto = formatNfcOrderDTO(updated);
  const recipientUser = (updated as { user?: { email?: string | null; preferredLocale?: string | null } }).user;
  if (
    nextStatus !== existing.status &&
    (nextStatus === "PRINTED" || nextStatus === "IN_TRANSIT" || nextStatus === "DELIVERED") &&
    recipientUser?.email
  ) {
    dispatchNfcOrderStatusEmail({
      email: recipientUser.email,
      preferredLocale: recipientUser.preferredLocale,
      status: nextStatus,
      dto,
    });
  }

  return dto;
}
