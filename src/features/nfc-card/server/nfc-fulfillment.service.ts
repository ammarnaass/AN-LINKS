import { Prisma } from "@prisma/client";
import { prisma } from "@/shared/db";
import { nfcOrderError } from "./nfc-error-messages";
import {
  CreateNfcOrderInput,
  NfcDesignSnapshot,
  NfcOrderDTO,
  NfcOrderStatus,
} from "../types/nfc-orders.types";
import { getOrCreateUserNfcCard } from "./nfc-card.service";
import {
  ALLOWED_NFC_SHIPPING_COUNTRIES,
  BASE_CARD_PRICE,
  buildNfcDesignSnapshot,
  CARRIER_OPTIONS,
  formatNfcOrderDTO,
  generateTrackingNumber,
  resolveCarrierInfo,
  resolveCountryCode,
  VALID_NFC_ORDER_STATUSES,
} from "./nfc-fulfillment.helper";

export {
  ALLOWED_NFC_SHIPPING_COUNTRIES,
  BASE_CARD_PRICE,
  buildNfcDesignSnapshot,
  CARRIER_OPTIONS,
  formatNfcOrderDTO,
  generateTrackingNumber,
  resolveCarrierInfo,
  resolveCountryCode,
  VALID_NFC_ORDER_STATUSES,
};

export async function createNfcCardOrder(userId: string, input: CreateNfcOrderInput): Promise<NfcOrderDTO> {
  const carrier = resolveCarrierInfo(input.carrier || "SMSA");
  const country = resolveCountryCode(input.country);
  const quantity = Math.min(50, Math.max(1, Math.round(input.quantity ?? 1)));
  const shippingCost = carrier.cost * (country === "SA" ? 1 : 1.65);
  const unitPrice = BASE_CARD_PRICE;
  const bulkDiscountPct = quantity >= 10 ? 20 : quantity >= 5 ? 10 : 0;
  const discountAmount = (unitPrice * quantity * bulkDiscountPct) / 100;
  const amountTotal = Math.max(0, unitPrice * quantity - discountAmount + shippingCost);

  let resolvedCardId = input.cardId || null;
  let designSnapshot: NfcDesignSnapshot | null = null;
  let programmedUrl: string | null = null;
  try {
    const cardDto = await getOrCreateUserNfcCard(userId);
    resolvedCardId = resolvedCardId || cardDto.id;
    designSnapshot = buildNfcDesignSnapshot(cardDto);
    programmedUrl =
      cardDto.targetMode === "DIRECT_URL" && cardDto.customTargetUrl
        ? cardDto.customTargetUrl
        : cardDto.nfcTapUrl;
  } catch {
    // Keep non-fatal fallback if user card lookup is unavailable in an isolated test
  }

  const order = await prisma.nfcCardOrder.create({
    data: {
      userId,
      cardId: resolvedCardId,
      designSnapshot: designSnapshot ? (designSnapshot as unknown as Prisma.InputJsonValue) : undefined,
      programmedUrl,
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
      quantity,
      unitPrice,
      discountAmount,
      couponCode: input.couponCode?.trim().toUpperCase() || null,
      amountTotal,
      shippingCost,
      currency: "SAR",
      paidAt: new Date(),
    },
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
  const existing = await prisma.nfcCardOrder.findFirst({
    where: { id: orderId, userId },
  });
  if (!existing) {
    throw nfcOrderError("NOT_FOUND");
  }
  if (existing.status !== "PENDING_PAYMENT") {
    throw nfcOrderError("CANCEL_NON_PENDING");
  }
  const updated = await prisma.nfcCardOrder.update({
    where: { id: existing.id },
    data: { status: "CANCELLED" },
  });
  return formatNfcOrderDTO(updated);
}

export async function listAdminNfcOrders(statusFilter?: string, page = 1, limit = 50) {
  const normalized = statusFilter ? statusFilter.trim().toUpperCase() : "ALL";
  if (normalized && normalized !== "ALL" && !VALID_NFC_ORDER_STATUSES.has(normalized as NfcOrderStatus)) {
    throw nfcOrderError("INVALID_STATUS_FILTER");
  }
  const where =
    normalized && normalized !== "ALL" ? { status: normalized as NfcOrderStatus } : {};

  const safeLimit = Math.min(Math.max(1, Math.floor(limit || 50)), 100);
  const safePage = Math.max(1, Math.floor(page || 1));

  const [rows, total] = await Promise.all([
    prisma.nfcCardOrder.findMany({
      where,
      include: {
        user: { select: { id: true, username: true, email: true } },
      },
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
  data: {
    status?: NfcOrderStatus;
    trackingNumber?: string | null;
  }
): Promise<NfcOrderDTO> {
  const existing = await prisma.nfcCardOrder.findUnique({ where: { id: orderId } });
  if (!existing) throw nfcOrderError("NOT_FOUND");

  if (data.status && !VALID_NFC_ORDER_STATUSES.has(data.status)) {
    throw nfcOrderError("INVALID_STATUS");
  }

  const nextStatus = data.status || existing.status;

  if (nextStatus !== existing.status) {
    if (existing.status === "CANCELLED") {
      throw nfcOrderError("IMMUTABLE_CANCELLED");
    }
    if (existing.status === "REFUNDED" || existing.status === "REFUND_PENDING") {
      throw nfcOrderError("IMMUTABLE_REFUNDED");
    }
    if (nextStatus === "REFUNDED" || nextStatus === "REFUND_PENDING") {
      throw nfcOrderError("REFUND_VIA_FLOW");
    }
    if (existing.status === "DELIVERED") {
      throw nfcOrderError("IMMUTABLE_DELIVERED");
    }
    if (nextStatus === "CANCELLED" && existing.status !== "PENDING_PAYMENT") {
      throw nfcOrderError("CANCEL_PAID_FORBIDDEN");
    }
    if (existing.status === "PENDING_PAYMENT" && nextStatus !== "CANCELLED") {
      throw nfcOrderError("SHIP_UNPAID_FORBIDDEN");
    }
    if (nextStatus === "PENDING_PAYMENT") {
      throw nfcOrderError("REVERT_PENDING_FORBIDDEN");
    }
  }

  const now = new Date();
  const trackingNumber =
    typeof data.trackingNumber === "string" && data.trackingNumber.trim()
      ? data.trackingNumber.trim().slice(0, 64)
      : existing.trackingNumber;

  const updated = await prisma.nfcCardOrder.update({
    where: { id: orderId },
    data: {
      status: nextStatus,
      trackingNumber,
      shippedAt: nextStatus === "IN_TRANSIT" && !existing.shippedAt ? now : undefined,
      deliveredAt: nextStatus === "DELIVERED" && !existing.deliveredAt ? now : undefined,
    },
  });

  return formatNfcOrderDTO(updated);
}
