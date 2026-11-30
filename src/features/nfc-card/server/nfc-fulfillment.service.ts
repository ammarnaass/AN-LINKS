import { prisma } from "@/shared/db";
import {
  NfcCarrier,
  NfcCarrierOption,
  CreateNfcOrderInput,
  NfcOrderDTO,
  NfcOrderStatus,
} from "../types/nfc-orders.types";

export const CARRIER_OPTIONS: Record<NfcCarrier, NfcCarrierOption> = {
  SMSA: {
    code: "SMSA",
    nameAr: "سمسا إكسبريس (SMSA)",
    nameEn: "SMSA Express",
    cost: 28,
    currency: "SAR",
    estimatedDays: "2-3 أيام عمل",
    trackingBaseUrl: "https://www.smsaexpress.com/track/",
  },
  ARAMEX: {
    code: "ARAMEX",
    nameAr: "أرامكس (Aramex)",
    nameEn: "Aramex Priority",
    cost: 32,
    currency: "SAR",
    estimatedDays: "1-2 يوم عمل",
    trackingBaseUrl: "https://www.aramex.com/track/results?mode=0&ShipmentNumber=",
  },
  SPL: {
    code: "SPL",
    nameAr: "سبل - البريد السعودي (SPL)",
    nameEn: "Saudi Post (SPL)",
    cost: 18,
    currency: "SAR",
    estimatedDays: "3-5 أيام عمل",
    trackingBaseUrl: "https://splonline.com.sa/ar/tracking/?tracking=",
  },
};

export const BASE_CARD_PRICE = 99.0;

export function resolveCarrierInfo(carrierCode: string): NfcCarrierOption {
  const code = (carrierCode || "SMSA").toUpperCase() as NfcCarrier;
  return CARRIER_OPTIONS[code] || CARRIER_OPTIONS.SMSA;
}

export function generateTrackingNumber(carrierCode: NfcCarrier): string {
  const randomDigits = Math.floor(10000000 + Math.random() * 90000000);
  return `${carrierCode}-${randomDigits}`;
}

export function formatNfcOrderDTO(row: any): NfcOrderDTO {
  const carrierInfo = resolveCarrierInfo(row.carrier);
  const trackingUrl = row.trackingNumber ? `${carrierInfo.trackingBaseUrl}${row.trackingNumber}` : null;

  return {
    id: row.id,
    cardId: row.cardId,
    recipientName: row.recipientName,
    phoneNumber: row.phoneNumber,
    country: row.country,
    city: row.city,
    district: row.district,
    streetAddress: row.streetAddress,
    postalCode: row.postalCode,
    carrier: row.carrier,
    carrierNameAr: carrierInfo.nameAr,
    trackingNumber: row.trackingNumber,
    trackingUrl,
    status: row.status,
    amountTotal: row.amountTotal,
    shippingCost: row.shippingCost,
    currency: row.currency,
    paidAt: row.paidAt ? row.paidAt.toISOString() : null,
    shippedAt: row.shippedAt ? row.shippedAt.toISOString() : null,
    deliveredAt: row.deliveredAt ? row.deliveredAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function createNfcCardOrder(userId: string, input: CreateNfcOrderInput): Promise<NfcOrderDTO> {
  const carrierCode = (input.carrier || "SMSA").toUpperCase() as NfcCarrier;
  const carrier = CARRIER_OPTIONS[carrierCode] || CARRIER_OPTIONS.SMSA;
  const shippingCost = carrier.cost;
  const amountTotal = BASE_CARD_PRICE + shippingCost;

  const order = await prisma.nfcCardOrder.create({
    data: {
      userId,
      cardId: input.cardId || null,
      recipientName: input.recipientName.trim().slice(0, 100),
      phoneNumber: input.phoneNumber.trim().slice(0, 30),
      country: "SA",
      city: input.city.trim().slice(0, 60),
      district: input.district?.trim().slice(0, 60) || null,
      streetAddress: input.streetAddress.trim().slice(0, 200),
      postalCode: input.postalCode?.trim().slice(0, 20) || null,
      carrier: carrier.code,
      status: "PAID_PENDING_PRINT", // Default for simulated/authenticated order checkout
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

export async function listAdminNfcOrders(statusFilter?: string) {
  const validStatus =
    statusFilter && statusFilter !== "ALL" ? statusFilter.trim().toUpperCase() : undefined;
  const rows = await prisma.nfcCardOrder.findMany({
    where: validStatus ? { status: validStatus as NfcOrderStatus } : {},
    include: {
      user: { select: { id: true, username: true, email: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return rows.map((row) => ({
    ...formatNfcOrderDTO(row),
    username: row.user?.username || "",
    userEmail: row.user?.email || "",
  }));
}

const VALID_NFC_ORDER_STATUSES = new Set<NfcOrderStatus>([
  "PENDING_PAYMENT",
  "PAID_PENDING_PRINT",
  "PRINTED",
  "IN_TRANSIT",
  "DELIVERED",
  "CANCELLED",
]);

export async function updateNfcOrderStatusByAdmin(
  orderId: string,
  data: {
    status?: NfcOrderStatus;
    trackingNumber?: string | null;
  }
): Promise<NfcOrderDTO> {
  const existing = await prisma.nfcCardOrder.findUnique({ where: { id: orderId } });
  if (!existing) throw new Error("طلب بطاقة NFC غير موجود");

  if (data.status && !VALID_NFC_ORDER_STATUSES.has(data.status)) {
    throw new Error("حالة طلب NFC غير صالحة");
  }

  const carrier = resolveCarrierInfo(existing.carrier);
  const now = new Date();
  const nextStatus = data.status || existing.status;
  const trackingNumber =
    typeof data.trackingNumber === "string" && data.trackingNumber.trim()
      ? data.trackingNumber.trim().slice(0, 64)
      : nextStatus === "IN_TRANSIT" && !existing.trackingNumber
        ? generateTrackingNumber(carrier.code)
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
