import { nfcOrderError } from "./nfc-error-messages";
import type { NfcOrderStatus } from "../types/nfc-orders.types";

export const ALLOWED_FORWARD_TRANSITIONS: Partial<Record<NfcOrderStatus, Set<NfcOrderStatus>>> = {
  PAID_PENDING_PRINT: new Set(["PRINTED"]),
  PRINTED: new Set(["IN_TRANSIT"]),
  IN_TRANSIT: new Set(["DELIVERED"]),
};

/** Validates an admin-driven NFC order status change against the fulfillment state machine. */
export function assertNfcOrderStatusTransition(
  existingStatus: NfcOrderStatus,
  nextStatus: NfcOrderStatus
): void {
  if (nextStatus === existingStatus) return;

  if (existingStatus === "CANCELLED") throw nfcOrderError("IMMUTABLE_CANCELLED");
  if (existingStatus === "REFUNDED" || existingStatus === "REFUND_PENDING") throw nfcOrderError("IMMUTABLE_REFUNDED");
  if (nextStatus === "REFUNDED" || nextStatus === "REFUND_PENDING") throw nfcOrderError("REFUND_VIA_FLOW");
  if (existingStatus === "DELIVERED") throw nfcOrderError("IMMUTABLE_DELIVERED");
  if (nextStatus === "CANCELLED" && existingStatus !== "PENDING_PAYMENT") throw nfcOrderError("CANCEL_PAID_FORBIDDEN");
  if (existingStatus === "PENDING_PAYMENT" && nextStatus !== "CANCELLED") throw nfcOrderError("SHIP_UNPAID_FORBIDDEN");
  if (nextStatus === "PENDING_PAYMENT") throw nfcOrderError("REVERT_PENDING_FORBIDDEN");

  const allowedTargets = ALLOWED_FORWARD_TRANSITIONS[existingStatus];
  if (allowedTargets && !allowedTargets.has(nextStatus)) {
    throw nfcOrderError("INVALID_TRANSITION");
  }
}

/** Normalizes admin-supplied tracking fields, falling back to the existing order values. */
export function resolveTrackingUpdate(
  existing: { trackingNumber: string | null; trackingUrl: string | null },
  data: { trackingNumber?: string | null; trackingUrl?: string | null }
): { trackingNumber: string | null; trackingUrl: string | null } {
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

  return { trackingNumber, trackingUrl };
}
