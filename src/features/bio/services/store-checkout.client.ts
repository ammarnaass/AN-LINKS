import { getDictionary, LOCALE_COOKIE_NAME, normalizeLocale } from "@/shared/i18n";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import type { StoreReceiptBannerItem } from "../types/bio.types";

export async function claimPendingStoreOrder(
  username: string,
  ref: string
): Promise<StoreReceiptBannerItem | null> {
  if (typeof window === "undefined") return null;
  const email = window.sessionStorage.getItem(`anlinks_pending_order_${ref}`) || "";
  try {
    const res = await fetch(`/api/bio/${encodeURIComponent(username)}/checkout/claim`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ref, kind: "order", email }),
    });
    const d = await res.json();
    if (d?.success && !d.pending) {
      if (d.entitlementToken) {
        window.localStorage.setItem(`anlinks_media_token_${d.productId}`, d.entitlementToken);
        window.dispatchEvent(new CustomEvent("anlinks-media-unlocked", { detail: { productId: d.productId } }));
      }
      return d;
    }
  } catch {
    return null;
  }
  return null;
}

export async function postStoreCheckoutRequest(params: {
  username: string;
  productId: string;
  buyerEmail: string;
  buyerPhone?: string;
  couponCode?: string;
  gatewayCode: string;
  includeOrderBump: boolean;
  displayCurrency?: string;
}) {
  const sp = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
  const res = await fetch(`/api/bio/${encodeURIComponent(params.username)}/checkout`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      productId: params.productId,
      buyerEmail: params.buyerEmail,
      buyerPhone: params.buyerPhone || undefined,
      couponCode: params.couponCode || undefined,
      gatewayCode: params.gatewayCode,
      includeOrderBump: params.includeOrderBump,
      displayCurrency: params.displayCurrency || undefined,
      utmSource: sp?.get("utm_source") || undefined,
      utmMedium: sp?.get("utm_medium") || undefined,
      utmCampaign: sp?.get("utm_campaign") || undefined,
    }),
  });
  const data = await res.json();
  return { ok: res.ok && Boolean(data.success), data };
}

function resolveBrowserLocale(explicitLocale?: Locale): Locale {
  if (explicitLocale) return explicitLocale;
  if (typeof document !== "undefined") {
    const match = document.cookie.match(new RegExp(`(?:^|; )${LOCALE_COOKIE_NAME}=([^;]*)`));
    if (match?.[1]) return normalizeLocale(decodeURIComponent(match[1]));
    if (document.documentElement?.lang) return normalizeLocale(document.documentElement.lang);
  }
  return "ar";
}

export async function validateStoreCouponRequest(
  username: string,
  productId: string,
  code: string,
  locale?: Locale
): Promise<{ ok: boolean; discountAmount: number; code?: string; error?: string }> {
  const res = await fetch(`/api/bio/${encodeURIComponent(username)}/checkout/validate-coupon`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ productId, code }),
  });
  const d = await res.json();
  if (!res.ok || !d.success) {
    const dict = getDictionary(resolveBrowserLocale(locale));
    return { ok: false, discountAmount: 0, error: d.error || dict.bio.storeInvalidCoupon };
  }
  return { ok: true, discountAmount: Number(d.discountAmount) || 0, code: d.code };
}
