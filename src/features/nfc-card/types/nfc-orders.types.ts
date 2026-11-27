export type NfcCarrier = "SMSA" | "ARAMEX" | "SPL";

export type NfcOrderStatus =
  | "PENDING_PAYMENT"
  | "PAID_PENDING_PRINT"
  | "PRINTED"
  | "IN_TRANSIT"
  | "DELIVERED"
  | "CANCELLED";

export interface NfcCarrierOption {
  code: NfcCarrier;
  nameAr: string;
  nameEn: string;
  cost: number;
  currency: string;
  estimatedDays: string;
  trackingBaseUrl: string;
}

export interface CreateNfcOrderInput {
  cardId?: string;
  recipientName: string;
  phoneNumber: string;
  city: string;
  district?: string;
  streetAddress: string;
  postalCode?: string;
  carrier?: NfcCarrier;
}

export interface NfcOrderDTO {
  id: string;
  cardId?: string | null;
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
  currency: string;
  paidAt?: string | null;
  shippedAt?: string | null;
  deliveredAt?: string | null;
  createdAt: string;
}
