import { fetchJson, postJson } from "@/shared/lib/api-client";
import type { NfcProductConfig } from "@/shared/types/nfc-product-config.types";
import type { AdminOAuthProviderDTO } from "../types/oauth.types";

export function fetchAdminOAuthProviders() {
  return fetchJson<{ success?: boolean; providers?: AdminOAuthProviderDTO[]; error?: string }>(
    "/api/admin/auth-providers"
  );
}

export function saveAdminOAuthProvider(payload: Record<string, unknown>) {
  return postJson<{ success?: boolean; providers?: AdminOAuthProviderDTO[]; error?: string }>(
    "/api/admin/auth-providers",
    payload,
    "PUT"
  );
}

export function fetchAdminBookings(status: string, search: string) {
  const q = new URLSearchParams({ status, search });
  return fetchJson<{
    success?: boolean;
    bookings?: unknown[];
    stats?: {
      totalBookings: number;
      confirmedOrCompleted: number;
      completedCount: number;
      totalServices: number;
      totalGmvSar: number;
      totalCommissionSar: number;
    };
    error?: string;
  }>(`/api/admin/bookings?${q.toString()}`);
}

export function cancelAdminBooking(bookingId: string, cancelReason: string) {
  return postJson<{ success?: boolean; error?: string }>(
    "/api/admin/bookings",
    { bookingId, action: "cancel", cancelReason },
    "PATCH"
  );
}

export function fetchAdminNfcOrders(statusFilter?: string) {
  const qs = statusFilter && statusFilter !== "ALL" ? `?status=${encodeURIComponent(statusFilter)}` : "";
  return fetchJson<{ success?: boolean; orders?: unknown[]; error?: string }>(
    `/api/admin/nfc-orders${qs}`
  );
}

export function updateAdminNfcOrder(id: string, payload: Record<string, unknown>) {
  return postJson<{
    success?: boolean;
    order?: { status: string; trackingNumber?: string | null; trackingUrl?: string | null };
    error?: string;
  }>(`/api/admin/nfc-orders/${encodeURIComponent(id)}`, payload, "PATCH");
}

export function refundAdminNfcOrder(id: string, reason?: string) {
  return postJson<{ success?: boolean; order?: { status: string }; error?: string }>(
    `/api/admin/nfc-orders/${encodeURIComponent(id)}/refund`,
    { reason }
  );
}

export function fetchAdminNfcProductConfig() {
  return fetchJson<{
    success?: boolean;
    config?: NfcProductConfig;
    configVersion?: string;
    updatedAt?: string | null;
    activeCurrencies?: string[];
    error?: string;
  }>("/api/admin/nfc-product");
}

export function updateAdminNfcProductConfig(payload: {
  config: NfcProductConfig;
  expectedUpdatedAt?: string | null;
}) {
  return postJson<{
    success?: boolean;
    config?: NfcProductConfig;
    configVersion?: string;
    updatedAt?: string;
    error?: string;
  }>("/api/admin/nfc-product", payload, "PUT");
}

export function fetchAdminPayoutRequests() {
  return fetchJson<{
    success?: boolean;
    requests?: unknown[];
    sarieEnabled?: boolean;
    error?: string;
  }>("/api/admin/payouts");
}

export function processAdminPayoutAction(payload: {
  payoutId: string;
  action: string;
  transferReference?: string;
  rejectionReason?: string;
}) {
  return postJson<{ success?: boolean; error?: string }>("/api/admin/payouts", payload, "PATCH");
}
