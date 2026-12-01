import { Prisma } from "@prisma/client";
import { prisma } from "@/shared/db";
import { NfcCardConfigDTO } from "../types/nfc.types";
import {
  NfcCarrier,
  NfcCarrierOption,
  CreateNfcOrderInput,
  NfcDesignSnapshot,
  NfcOrderDTO,
  NfcOrderStatus,
} from "../types/nfc-orders.types";
import { getOrCreateUserNfcCard } from "../services/nfc-card.service";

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

export const ALLOWED_NFC_SHIPPING_COUNTRIES = [
  { code: "SA", labelAr: "المملكة العربية السعودية" },
  { code: "AE", labelAr: "الإمارات العربية المتحدة" },
  { code: "KW", labelAr: "دولة الكويت" },
  { code: "BH", labelAr: "مملكة البحرين" },
  { code: "QA", labelAr: "دولة قطر" },
  { code: "OM", labelAr: "سلطنة عُمان" },
] as const;

const ALLOWED_COUNTRY_CODES = new Set<string>(ALLOWED_NFC_SHIPPING_COUNTRIES.map((c) => c.code));

export const BASE_CARD_PRICE = 99.0;

export function resolveCountryCode(rawCountry?: unknown): string {
  if (typeof rawCountry !== "string") return "SA";
  const upper = rawCountry.trim().toUpperCase();
  return ALLOWED_COUNTRY_CODES.has(upper) ? upper : "SA";
}

export function resolveCarrierInfo(carrierCode: unknown): NfcCarrierOption {
  const code = (typeof carrierCode === "string" ? carrierCode : "SMSA").toUpperCase() as NfcCarrier;
  return CARRIER_OPTIONS[code] || CARRIER_OPTIONS.SMSA;
}

export function generateTrackingNumber(carrierCode: NfcCarrier): string {
  const randomDigits = Math.floor(10000000 + Math.random() * 90000000);
  return `${carrierCode}-${randomDigits}`;
}

export function buildNfcDesignSnapshot(card: NfcCardConfigDTO): NfcDesignSnapshot {
  return {
    cardCode: card.cardCode,
    nfcTapUrl: card.nfcTapUrl,
    qrScanUrl: card.qrScanUrl,
    username: card.username,
    avatarUrl: card.avatarUrl,
    cardTitle: card.cardTitle,
    cardSubtitle: card.cardSubtitle,
    material: card.material,
    orientation: card.orientation,
    accentColor: card.accentColor,
    customBgColor: card.customBgColor,
    customTextColor: card.customTextColor,
    cardShape: card.cardShape,
    cardPattern: card.cardPattern,
    showAvatar: card.showAvatar,
    showNfcIcon: card.showNfcIcon,
    showQrOnBack: card.showQrOnBack,
    showBarcodeOnBack: card.showBarcodeOnBack,
    qrForeground: card.qrForeground,
    qrBackground: card.qrBackground,
    barcodeValue: card.barcodeValue,
  };
}

export function formatNfcOrderDTO(row: any): NfcOrderDTO {
  const carrierInfo = resolveCarrierInfo(row.carrier);
  const trackingUrl = row.trackingNumber
    ? `${carrierInfo.trackingBaseUrl}${encodeURIComponent(String(row.trackingNumber))}`
    : null;

  return {
    id: row.id,
    cardId: row.cardId,
    designSnapshot: (row.designSnapshot as NfcDesignSnapshot | null | undefined) ?? null,
    isSandbox: Boolean(row.isSandbox),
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
  const carrier = resolveCarrierInfo(input.carrier || "SMSA");
  const country = resolveCountryCode(input.country);
  const shippingCost = carrier.cost;
  const amountTotal = BASE_CARD_PRICE + shippingCost;

  let resolvedCardId = input.cardId || null;
  let designSnapshot: NfcDesignSnapshot | null = null;
  try {
    const cardDto = await getOrCreateUserNfcCard(userId);
    resolvedCardId = resolvedCardId || cardDto.id;
    designSnapshot = buildNfcDesignSnapshot(cardDto);
  } catch {
    // Keep non-fatal fallback if user card lookup is unavailable in an isolated test
  }

  const order = await prisma.nfcCardOrder.create({
    data: {
      userId,
      cardId: resolvedCardId,
      designSnapshot: designSnapshot ? (designSnapshot as unknown as Prisma.InputJsonValue) : undefined,
      isSandbox: true,
      recipientName: input.recipientName.trim().slice(0, 100),
      phoneNumber: input.phoneNumber.trim().slice(0, 30),
      country,
      city: input.city.trim().slice(0, 60),
      district: input.district?.trim().slice(0, 60) || null,
      streetAddress: input.streetAddress.trim().slice(0, 200),
      postalCode: input.postalCode?.trim().slice(0, 20) || null,
      carrier: carrier.code,
      status: "PAID_PENDING_PRINT",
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
    throw new Error("طلب البطاقة غير موجود");
  }
  if (existing.status !== "PENDING_PAYMENT") {
    throw new Error("لا يمكن إلغاء إلا الطلبات التي ما زالت بانتظار الدفع");
  }
  const updated = await prisma.nfcCardOrder.update({
    where: { id: existing.id },
    data: { status: "CANCELLED" },
  });
  return formatNfcOrderDTO(updated);
}

export const VALID_NFC_ORDER_STATUSES = new Set<NfcOrderStatus>([
  "PENDING_PAYMENT",
  "PAID_PENDING_PRINT",
  "PRINTED",
  "IN_TRANSIT",
  "DELIVERED",
  "CANCELLED",
]);

export async function listAdminNfcOrders(statusFilter?: string, page = 1, limit = 50) {
  const normalized = statusFilter ? statusFilter.trim().toUpperCase() : "ALL";
  if (normalized && normalized !== "ALL" && !VALID_NFC_ORDER_STATUSES.has(normalized as NfcOrderStatus)) {
    throw new Error("حالة تصفية الطلبات غير صالحة");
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
  if (!existing) throw new Error("طلب بطاقة NFC غير موجود");

  if (data.status && !VALID_NFC_ORDER_STATUSES.has(data.status)) {
    throw new Error("حالة طلب NFC غير صالحة");
  }

  const nextStatus = data.status || existing.status;

  if (nextStatus !== existing.status) {
    if (existing.status === "CANCELLED") {
      throw new Error("لا يمكن تغيير حالة طلب ملغى");
    }
    if (existing.status === "DELIVERED") {
      throw new Error("لا يمكن تغيير حالة طلب تم تسليمه بالفعل");
    }
    if (existing.status === "PENDING_PAYMENT" && nextStatus !== "CANCELLED") {
      throw new Error("لا يمكن تجهيز أو شحن طلب لم يُؤكَّد دفعه بعد");
    }
    if (nextStatus === "PENDING_PAYMENT") {
      throw new Error("لا يمكن إرجاع الطلب إلى بانتظار الدفع");
    }
  }

  const carrier = resolveCarrierInfo(existing.carrier);
  const now = new Date();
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
