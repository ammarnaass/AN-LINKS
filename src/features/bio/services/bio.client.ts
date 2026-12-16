import { fetchJson, postJson } from "@/shared/lib/api-client";

export function trackBioProfileView(username: string): Promise<void> {
  return fetch(`/api/views/${encodeURIComponent(username)}`, { method: "POST" })
    .then(() => undefined)
    .catch(() => undefined);
}

export function fetchPublicCurrencies() {
  return fetchJson<{
    success?: boolean;
    baseCurrency?: string;
    detectedCurrency?: string;
    currencies?: Array<{
      code: string;
      symbol: string;
      nameAr?: string;
      decimals?: number;
      rate?: number;
      exchangeRateToUSD?: number;
      isBase?: boolean;
    }>;
  }>("/api/currencies");
}

export function verifyBioLinkGate(linkId: string, pin: string) {
  return postJson<{ success?: boolean; redirectUrl?: string; error?: string }>(
    "/api/bio/verify-link",
    { linkId, pin }
  );
}

export function unlockBioGatedMedia(productId: string, token: string) {
  return postJson<{ success?: boolean; unlocked?: boolean; mediaUrl?: string }>(
    "/api/bio/unlock-media",
    { productId, token }
  );
}

export function bookBioConsultation(username: string, payload: Record<string, unknown>) {
  return postJson<{
    success?: boolean;
    pending?: boolean;
    checkoutUrl?: string;
    claimRef?: string;
    booking?: unknown;
    calendarUrls?: { google?: string; outlook?: string; ics?: string };
    manageUrl?: string;
    error?: string;
  }>(`/api/bio/${encodeURIComponent(username)}/appointments/book`, payload);
}

export function claimPendingBioBooking(username: string, ref: string, email: string) {
  return postJson<{ success?: boolean; pending?: boolean; booking?: unknown }>(
    `/api/bio/${encodeURIComponent(username)}/checkout/claim`,
    { ref, kind: "booking", email }
  );
}
