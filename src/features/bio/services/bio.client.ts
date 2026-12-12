import { fetchJson, postJson } from "@/shared/lib/api-client";

export function trackBioProfileView(username: string): Promise<void> {
  return fetch(`/api/views/${encodeURIComponent(username)}`, { method: "POST" })
    .then(() => undefined)
    .catch(() => undefined);
}

export function fetchPublicCurrencies() {
  return fetchJson<{
    success?: boolean;
    currencies?: Array<{
      code: string;
      symbol: string;
      nameAr?: string;
      exchangeRateToUSD: number;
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

export function fetchBioAvailableSlots(username: string, serviceId: string, date: string) {
  return fetchJson<{
    success?: boolean;
    slots?: Array<{ startDateTime: string; endDateTime: string; [key: string]: unknown }>;
    creatorTimezone?: string;
    timezone?: string;
    availableDaysMask?: number[];
    blockedDates?: string[];
    isBlockedDate?: boolean;
    blockReason?: string;
    gateways?: unknown[];
    error?: string;
  }>(
    `/api/bio/${encodeURIComponent(username)}/appointments/slots?serviceId=${encodeURIComponent(
      serviceId
    )}&date=${encodeURIComponent(date)}`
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
