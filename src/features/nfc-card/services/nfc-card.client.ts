import { fetchJson, postJson } from "@/shared/lib/api-client";

export async function fetchNfcCardOrders() {
  return fetchJson<{
    success?: boolean;
    orders?: unknown[];
    baseCardPrice?: number;
    carrierOptions?: unknown[];
    shippingCountries?: string[];
    error?: string;
  }>("/api/nfc-card/orders");
}

export async function createNfcCardOrderRequest(payload: Record<string, unknown>) {
  return postJson<{
    success?: boolean;
    order?: unknown;
    pending?: boolean;
    checkoutUrl?: string;
    error?: string;
  }>("/api/nfc-card/orders", payload);
}

export async function cancelNfcCardOrder(orderId: string) {
  return fetchJson<{ success?: boolean; error?: string }>(
    `/api/nfc-card/orders?id=${encodeURIComponent(orderId)}`,
    { method: "DELETE" }
  );
}
