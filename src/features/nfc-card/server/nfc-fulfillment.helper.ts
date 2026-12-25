import type { NfcCardConfigDTO } from "../types/nfc.types";
import type {
  NfcCarrier,
  NfcDesignSnapshot,
  NfcOrderDTO,
  NfcOrderStatus,
} from "../types/nfc-orders.types";
import {
  ALLOWED_NFC_SHIPPING_COUNTRIES,
  BASE_CARD_PRICE,
  CARRIER_OPTIONS,
  isValidCardMaterial,
  isValidCarrierCode,
  isValidCountryCode,
  resolveCarrierInfo,
  resolveCountryCode,
  VALID_NFC_ORDER_STATUSES,
} from "./nfc-fulfillment.constants";

export {
  CARRIER_OPTIONS,
  ALLOWED_NFC_SHIPPING_COUNTRIES,
  BASE_CARD_PRICE,
  VALID_NFC_ORDER_STATUSES,
  isValidCountryCode,
  isValidCarrierCode,
  isValidCardMaterial,
  resolveCountryCode,
  resolveCarrierInfo,
};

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
