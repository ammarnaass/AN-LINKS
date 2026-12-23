import type {
  NfcCardMaterial,
  NfcCardOrientation,
  NfcCardPattern,
  NfcCardShape,
  NfcDesignConfig,
  NfcTargetMode,
} from "./nfc.types";

export type NfcCarrier = "SMSA" | "ARAMEX" | "SPL";

export type NfcOrderStatus =
  | "PENDING_PAYMENT"
  | "PAID_PENDING_PRINT"
  | "PRINTED"
  | "IN_TRANSIT"
  | "DELIVERED"
  | "CANCELLED"
  | "REFUND_PENDING"
  | "REFUNDED";

export interface NfcCarrierOption {
  code: NfcCarrier;
  nameAr: string;
  nameEn: string;
  nameFr?: string;
  cost: number;
  currency: string;
  estimatedDays: string;
  estimatedDaysEn?: string;
  estimatedDaysFr?: string;
  trackingBaseUrl: string;
}

export interface NfcShippingCountryOption {
  code: string;
  labelAr: string;
  labelEn: string;
  labelFr: string;
  shippingMultiplier?: number;
}

export interface NfcDesignSnapshot {
  cardCode: string;
  nfcTapUrl: string;
  qrScanUrl: string;
  username: string;
  avatarUrl: string | null;
  cardTitle: string;
  cardSubtitle: string;
  material: NfcCardMaterial;
  orientation: NfcCardOrientation;
  accentColor: string;
  customBgColor: string;
  customTextColor: string;
  cardShape: NfcCardShape;
  cardPattern: NfcCardPattern;
  targetMode?: NfcTargetMode;
  customTargetUrl?: string | null;
  showAvatar: boolean;
  showNfcIcon: boolean;
  showQrOnBack: boolean;
  showBarcodeOnBack: boolean;
  qrForeground: string;
  qrBackground: string;
  barcodeValue: string;
  designConfig?: NfcDesignConfig;
}

export interface CreateNfcOrderInput {
  cardId?: string;
  recipientName: string;
  phoneNumber: string;
  country?: string;
  city: string;
  district?: string;
  streetAddress: string;
  postalCode?: string;
  carrier?: NfcCarrier;
  quantity?: number;
  couponCode?: string;
  orderNotes?: string;
  currency?: string;
  idempotencyKey?: string;
}

export interface NfcOrderQuote {
  material: string;
  quantity: number;
  country: string;
  carrier: NfcCarrier;
  currency: string;
  referenceCurrency: string;
  configVersion: string;
  unitPrice: number;
  materialSurcharge: number;
  subtotal: number;
  bulkDiscountPercent: number;
  couponCode: string | null;
  couponDiscountPercent: number;
  couponError?: string;
  appliedDiscountSource: "bulk" | "coupon" | "none";
  discountAmount: number;
  shippingCost: number;
  regionShippingMultiplier: number;
  totalAmount: number;
  unitPriceSar: number;
  shippingSar: number;
  discountSar: number;
  totalSar: number;
  liveGatewayAvailable: boolean;
  isOrderingEnabled: boolean;
}

export interface NfcOrderDTO {
  id: string;
  cardId?: string | null;
  designSnapshot?: NfcDesignSnapshot | null;
  isSandbox?: boolean;
  recipientName: string;
  phoneNumber: string;
  country: string;
  city: string;
  district?: string | null;
  streetAddress: string;
  postalCode?: string | null;
  carrier: NfcCarrier | string;
  carrierNameAr?: string;
  trackingNumber?: string | null;
  trackingUrl?: string | null;
  status: NfcOrderStatus | string;
  amountTotal: number;
  shippingCost: number;
  quantity?: number;
  unitPrice?: number;
  discountAmount?: number;
  couponCode?: string | null;
  orderNotes?: string | null;
  programmedUrl?: string | null;
  currency: string;
  paidAt?: string | null;
  shippedAt?: string | null;
  deliveredAt?: string | null;
  createdAt: string;
}
