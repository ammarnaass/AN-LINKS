import { NfcCardConfigDTO, NfcCardMaterial } from "../types/nfc.types";
import {
  NfcCarrier,
  NfcCarrierOption,
  NfcDesignSnapshot,
  NfcOrderDTO,
  NfcOrderStatus,
  NfcShippingCountryOption,
} from "../types/nfc-orders.types";

export const CARRIER_OPTIONS: Record<NfcCarrier, NfcCarrierOption> = {
  SMSA: {
    code: "SMSA",
    nameAr: "سمسا إكسبريس (SMSA)",
    nameEn: "SMSA Express",
    nameFr: "SMSA Express",
    cost: 28,
    currency: "SAR",
    estimatedDays: "2-3 أيام عمل",
    trackingBaseUrl: "",
  },
  ARAMEX: {
    code: "ARAMEX",
    nameAr: "أرامكس (Aramex)",
    nameEn: "Aramex Priority",
    nameFr: "Aramex Prioritaire",
    cost: 32,
    currency: "SAR",
    estimatedDays: "1-2 يوم عمل",
    trackingBaseUrl: "",
  },
  SPL: {
    code: "SPL",
    nameAr: "سبل - البريد السعودي (SPL)",
    nameEn: "Saudi Post (SPL)",
    nameFr: "Poste Saoudienne (SPL)",
    cost: 18,
    currency: "SAR",
    estimatedDays: "3-5 أيام عمل",
    trackingBaseUrl: "",
  },
};

export const ALLOWED_NFC_SHIPPING_COUNTRIES: readonly NfcShippingCountryOption[] = [
  { code: "SA", labelAr: "المملكة العربية السعودية", labelEn: "Saudi Arabia", labelFr: "Arabie saoudite" },
  { code: "AE", labelAr: "الإمارات العربية المتحدة", labelEn: "United Arab Emirates", labelFr: "Émirats arabes unis" },
  { code: "KW", labelAr: "دولة الكويت", labelEn: "Kuwait", labelFr: "Koweït" },
  { code: "BH", labelAr: "مملكة البحرين", labelEn: "Bahrain", labelFr: "Bahreïn" },
  { code: "QA", labelAr: "دولة قطر", labelEn: "Qatar", labelFr: "Qatar" },
  { code: "OM", labelAr: "سلطنة عُمان", labelEn: "Oman", labelFr: "Oman" },
] as const;

const ALLOWED_COUNTRY_CODES = new Set<string>(ALLOWED_NFC_SHIPPING_COUNTRIES.map((c) => c.code));
const ALLOWED_CARRIER_CODES = new Set<string>(Object.keys(CARRIER_OPTIONS));
const ALLOWED_MATERIALS = new Set<NfcCardMaterial>([
  "matte_black",
  "brushed_metal",
  "emerald_glass",
  "pearl_minimal",
  "royal_gold",
  "custom",
]);

export const BASE_CARD_PRICE = 99.0;

export const VALID_NFC_ORDER_STATUSES = new Set<NfcOrderStatus>([
  "PENDING_PAYMENT",
  "PAID_PENDING_PRINT",
  "PRINTED",
  "IN_TRANSIT",
  "DELIVERED",
  "CANCELLED",
  "REFUND_PENDING",
  "REFUNDED",
]);

export function isValidCountryCode(rawCountry: unknown): boolean {
  return typeof rawCountry === "string" && ALLOWED_COUNTRY_CODES.has(rawCountry.trim().toUpperCase());
}

export function isValidCarrierCode(rawCarrier: unknown): boolean {
  return typeof rawCarrier === "string" && ALLOWED_CARRIER_CODES.has(rawCarrier.trim().toUpperCase());
}

export function isValidCardMaterial(rawMaterial: unknown): boolean {
  return typeof rawMaterial === "string" && ALLOWED_MATERIALS.has(rawMaterial.trim().toLowerCase() as NfcCardMaterial);
}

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
    targetMode: card.targetMode,
    customTargetUrl: card.customTargetUrl,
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
  const trackingUrl =
    typeof row.trackingUrl === "string" && /^https?:\/\//i.test(row.trackingUrl.trim())
      ? row.trackingUrl.trim()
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
