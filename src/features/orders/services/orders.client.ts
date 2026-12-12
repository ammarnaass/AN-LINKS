import { fetchJson, postJson } from "@/shared/lib/api-client";
import type { BuyerLibraryOrderItem } from "../types/orders.types";

export async function fetchBuyerLibraryOrders(token: string) {
  return fetchJson<{
    success?: boolean;
    email?: string;
    orders?: BuyerLibraryOrderItem[];
    error?: string;
  }>(`/api/library/orders?token=${encodeURIComponent(token)}`);
}

export async function requestBuyerLibraryMagicLink(email: string) {
  return postJson<{
    success?: boolean;
    message?: string;
    orders?: BuyerLibraryOrderItem[];
    error?: string;
  }>("/api/library/request", { email });
}

export async function fetchAbandonedRecoveryCount() {
  return fetchJson<{ success?: boolean; recoverableCount?: number; error?: string }>(
    "/api/orders/recovery"
  );
}

export async function triggerAbandonedRecoveryBatch() {
  return fetchJson<{ success?: boolean; sentCount?: number; message?: string; error?: string }>(
    "/api/orders/recovery",
    { method: "POST" }
  );
}

export async function fetchCreatorOrdersHistory() {
  return fetchJson<{ success?: boolean; orders?: unknown[]; stats?: unknown; error?: string }>(
    "/api/orders"
  );
}

export async function fetchOrderReceiptDetails(orderId: string) {
  return fetchJson<{ success?: boolean; receipt?: unknown; error?: string }>(
    `/api/orders/${encodeURIComponent(orderId)}/receipt`
  );
}
