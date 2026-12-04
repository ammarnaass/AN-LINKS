export const CONSENT_STORAGE_KEY = "anlinks_cookie_consent";
export const PWA_DISMISSED_STORAGE_KEY = "anlinks_pwa_dismissed";
export const COOKIE_CONSENT_UPDATED_EVENT = "anlinks:cookie-consent-updated";

export interface CookieConsentEventDetail {
  level?: "all" | "essential";
  isBannerVisible: boolean;
}

/**
 * Checks whether a cookie consent decision is already recorded in storage.
 * Returns true if storage access throws (e.g. restricted private contexts) so
 * unrelated overlays are not permanently blocked when the cookie banner stays hidden.
 */
export function hasCookieConsentDecision(
  storage?: Pick<Storage, "getItem"> | null
): boolean {
  try {
    const store =
      storage ?? (typeof window !== "undefined" ? window.localStorage : undefined);
    if (!store) return false;
    return Boolean(store.getItem(CONSENT_STORAGE_KEY));
  } catch {
    return true;
  }
}

/**
 * Broadcasts cookie banner visibility/decision changes to coordinate overlays.
 */
export function dispatchCookieConsentUpdate(detail: CookieConsentEventDetail): void {
  if (typeof window === "undefined" || typeof window.dispatchEvent !== "function") {
    return;
  }
  const EventCtor = typeof CustomEvent === "function" ? CustomEvent : null;
  if (EventCtor) {
    window.dispatchEvent(new EventCtor(COOKIE_CONSENT_UPDATED_EVENT, { detail }));
  }
}

/**
 * Ensures PwaInstallPrompt never renders while CookieConsentBanner is active or unresolved.
 */
export function shouldShowPwaPrompt(params: {
  isPromptReady: boolean;
  isBannerVisible: boolean;
  hasConsentDecision: boolean;
}): boolean {
  return params.isPromptReady && !params.isBannerVisible && params.hasConsentDecision;
}
