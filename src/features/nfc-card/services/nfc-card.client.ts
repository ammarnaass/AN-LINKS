import { fetchJson, postJson } from "@/shared/lib/api-client";
import type { NfcCardConfigDTO, UpdateNfcCardInput } from "../types/nfc.types";

export async function fetchNfcStudioCard() {
  return fetchJson<{ success?: boolean; card?: NfcCardConfigDTO; error?: string }>(
    "/api/nfc-card"
  );
}

export async function saveNfcStudioCard(payload: UpdateNfcCardInput) {
  return postJson<{ success?: boolean; card?: NfcCardConfigDTO; error?: string }>(
    "/api/nfc-card",
    payload,
    "PUT"
  );
}

export async function fetchCorsImageBlob(url: string, signal?: AbortSignal): Promise<Blob | null> {
  const res = await fetch(url, { mode: "cors", signal });
  if (!res.ok) return null;
  return res.blob();
}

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
