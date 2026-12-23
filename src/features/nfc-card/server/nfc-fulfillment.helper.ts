import { NfcCardConfigDTO } from "../types/nfc.types";
import {
  NfcCarrier,
  NfcCarrierOption,
  NfcDesignSnapshot,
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
    trackingBaseUrl: "https://www.smsaexpress.com/trackingdetails?tracknumbers=",
  },
  ARAMEX: {
    code: "ARAMEX",
    nameAr: "أرامكس (Aramex)",
    nameEn: "Aramex Priority",
    cost: 32,
    currency: "SAR",
    estimatedDays: "1-2 يوم عمل",
    trackingBaseUrl: "https://www.aramex.com/track/results?ShipmentNumber=",
  },
  SPL: {
    code: "SPL",
    nameAr: "سبل - البريد السعودي (SPL)",
    nameEn: "Saudi Post (SPL)",
    cost: 18,
    currency: "SAR",
    estimatedDays: "3-5 أيام عمل",
    trackingBaseUrl: "https://splonline.com.sa/en/tracking/?track=",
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

export const VALID_NFC_ORDER_STATUSES = new Set<NfcOrderStatus>([
  "PENDING_PAYMENT",
  "PAID_PENDING_PRINT",
  "PRINTED",
  "IN_TRANSIT",
  "DELIVERED",
  "CANCELLED",
  "REFUNDED",
]);

export function resolveCountryCode(rawCountry?: unknown): string {
  if (typeof rawCountry !== "string") return "SA";
  const upper = rawCountry.trim().toUpperCase();
  return ALLOWED_COUNTRY_CODES.has(upper) ? upper : "SA";
}

export function resolveCarrierInfo(carrierCode: unknown): NfcCarrierOption {
  const code = (typeof carrierCode === "string" ? carrierCode : "SMSA").toUpperCase() as NfcCarrier;
  return CARRIER_OPTIONS[code] || CARRIER_OPTIONS.SMSA;
}

/** @deprecated Tracking numbers must come from an explicit carrier/admin input; never synthesize fake IDs. */
export function generateTrackingNumber(_carrierCode: NfcCarrier): string {
  void _carrierCode;
  return "";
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
    ...(card.designConfig ? { designConfig: card.designConfig } : {}),
  };
}

export interface FormatNfcOrderRowInput {
  id: string;
  cardId: string | null;
  designSnapshot?: unknown;
  isSandbox?: boolean;
  recipientName: string;
  phoneNumber: string;
  country: string;
  city: string;
  district?: string | null;
  streetAddress?: string | null;
  postalCode?: string | null;
  carrier: string;
  trackingNumber?: string | null;
  trackingUrl?: string | null;
  status: string;
  amountTotal: number;
  shippingCost: number;
  quantity?: number;
  unitPrice?: number;
  discountAmount?: number;
  couponCode?: string | null;
  orderNotes?: string | null;
  programmedUrl?: string | null;
  currency: string;
  paidAt?: Date | null;
  shippedAt?: Date | null;
  deliveredAt?: Date | null;
  createdAt: Date;
}

export function formatNfcOrderDTO(row: FormatNfcOrderRowInput): NfcOrderDTO {
  const carrierInfo = resolveCarrierInfo(row.carrier);
  const trackingNumber =
    typeof row.trackingNumber === "string" && row.trackingNumber.trim()
      ? row.trackingNumber.trim()
      : null;
  const explicitTrackingUrl =
    typeof row.trackingUrl === "string" && /^https?:\/\//i.test(row.trackingUrl.trim())
      ? row.trackingUrl.trim()
      : null;
  const trackingUrl =
    explicitTrackingUrl ||
    (trackingNumber && carrierInfo.trackingBaseUrl
      ? `${carrierInfo.trackingBaseUrl}${encodeURIComponent(trackingNumber)}`
      : null);

  return {
    id: row.id,
    cardId: row.cardId,
    designSnapshot: (row.designSnapshot as NfcDesignSnapshot | null | undefined) ?? null,
    isSandbox: Boolean(row.isSandbox),
    recipientName: row.recipientName,
    phoneNumber: row.phoneNumber,
    country: row.country,
    city: row.city,
    district: row.district ?? null,
    streetAddress: row.streetAddress ?? "",
    postalCode: row.postalCode ?? null,
    carrier: row.carrier as NfcCarrier,
    carrierNameAr: carrierInfo.nameAr,
    trackingNumber,
    trackingUrl,
    status: row.status as NfcOrderStatus,
    amountTotal: row.amountTotal,
    shippingCost: row.shippingCost,
    quantity: row.quantity ?? 1,
    unitPrice: row.unitPrice ?? row.amountTotal,
    discountAmount: row.discountAmount ?? 0,
    couponCode: row.couponCode ?? null,
    orderNotes: row.orderNotes ?? null,
    programmedUrl: row.programmedUrl ?? null,
    currency: row.currency,
    paidAt: row.paidAt ? row.paidAt.toISOString() : null,
    shippedAt: row.shippedAt ? row.shippedAt.toISOString() : null,
    deliveredAt: row.deliveredAt ? row.deliveredAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}
