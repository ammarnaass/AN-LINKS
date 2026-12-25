import type { getCommerceExtraApiCopy } from "@/shared/i18n/utils/commerce-extra-api-i18n";
import type { NfcOrderQuote } from "../types/nfc-orders.types";

export type NfcCheckoutCopy = ReturnType<typeof getCommerceExtraApiCopy>;

export interface NfcCheckoutFailure {
  status: number;
  payload: {
    success: false;
    error: string;
    code?: string;
    quote?: NfcOrderQuote;
  };
}

export interface NfcCheckoutFields {
  recipientName: string;
  phoneNumber: string;
  city: string;
  streetAddress: string;
  district: string;
  postalCode: string;
  orderNotes: string;
  couponCode: string;
  idempotencyKey: string | null;
}

export function asTrimmed(val: unknown): string {
  return typeof val === "string" ? val.trim() : "";
}

export function parseNfcCheckoutFields(body: Record<string, unknown>): NfcCheckoutFields {
  return {
    recipientName: asTrimmed(body.recipientName),
    phoneNumber: asTrimmed(body.phoneNumber),
    city: asTrimmed(body.city),
    streetAddress: asTrimmed(body.streetAddress),
    district: asTrimmed(body.district),
    postalCode: asTrimmed(body.postalCode),
    orderNotes: asTrimmed(body.orderNotes).slice(0, 400),
    couponCode: asTrimmed(body.couponCode).toUpperCase(),
    idempotencyKey: asTrimmed(body.idempotencyKey).slice(0, 120) || null,
  };
}

export function validateNfcCheckoutRequiredFields(
  fields: NfcCheckoutFields,
  t: NfcCheckoutCopy
): NfcCheckoutFailure | null {
  if (!fields.recipientName) return { status: 400, payload: { success: false, error: t.nfcRecipientReq } };
  if (!fields.phoneNumber) return { status: 400, payload: { success: false, error: t.nfcPhoneReq } };
  if (!fields.city) return { status: 400, payload: { success: false, error: t.nfcCityReq } };
  if (!fields.streetAddress) return { status: 400, payload: { success: false, error: t.nfcAddressReq } };
  return null;
}
