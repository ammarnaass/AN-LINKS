import { fetchJson, postJson } from "@/shared/lib/api-client";
import type { NfcProductConfig } from "@/shared/types/nfc-product-config.types";
import type { NfcCardConfigDTO, UpdateNfcCardInput } from "../types/nfc.types";
import type { NfcOrderQuote, NfcShippingCountryOption } from "../types/nfc-orders.types";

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

export async function fetchNfcProfileContact() {
  return fetchJson<{ success?: boolean; profile?: { displayName?: string; phone?: string | null } }>(
    "/api/profile"
  );
}

export async function fetchCorsImageBlob(url: string, signal?: AbortSignal): Promise<Blob | null> {
  if (!url) return null;
  if (url.startsWith("/uploads/")) {
    try {
      const localRes = await fetch(url, { signal });
      if (localRes.ok) return localRes.blob();
    } catch {
      // fall through to proxy
    }
  } else {
    try {
      const directRes = await fetch(url, { mode: "cors", signal });
      if (directRes.ok) return directRes.blob();
    } catch {
      // fall through to same-origin asset proxy when storage lacks CORS headers
    }
  }
  try {
    const proxyRes = await fetch(
      `/api/nfc-card/asset-data?url=${encodeURIComponent(url)}`,
      { signal }
    );
    if (!proxyRes.ok) return null;
    return proxyRes.blob();
  } catch {
    return null;
  }
}

export async function uploadNfcCardMedia(
  file: File
): Promise<{ ok: boolean; url?: string; error?: string }> {
  try {
    const body = new FormData();
    body.append("file", file);
    const res = await fetch("/api/upload?purpose=nfc_media", {
      method: "POST",
      body,
    });
    const data = (await res.json()) as { success?: boolean; url?: string; error?: string };
    if (!res.ok || !data.success || !data.url) {
      return { ok: false, error: data.error || "Upload failed" };
    }
    return { ok: true, url: data.url };
  } catch {
    return { ok: false, error: "Network error" };
  }
}

export async function fetchNfcCardOrders() {
  return fetchJson<{
    success?: boolean;
    orders?: unknown[];
    baseCardPrice?: number;
    referenceCurrency?: string;
    configVersion?: string;
    productConfig?: NfcProductConfig;
    carrierOptions?: unknown[];
    shippingCountries?: (NfcShippingCountryOption & { shippingMultiplier?: number })[];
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

export async function fetchNfcOrderQuote(payload: {
  material?: string;
  quantity?: number;
  country?: string;
  carrier?: string;
  couponCode?: string;
  currency?: string;
}) {
  return postJson<{
    success?: boolean;
    quote?: NfcOrderQuote;
    error?: string;
  }>("/api/nfc-card/quote", payload);
}
