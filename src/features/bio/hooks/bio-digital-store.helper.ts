import type { DigitalProductItem, StoreGatewayOption } from "../types/bio.types";

/** Selects a compatible default gateway code for a target product's currency. */
export function resolveProductGatewayCode(
  productId: string | null,
  products: DigitalProductItem[],
  storeGateways: StoreGatewayOption[] | undefined,
  currentGatewayCode: string
): string | null {
  if (!productId || !storeGateways || storeGateways.length === 0) return null;
  const target = products.find((p) => p.id === productId);
  if (!target) return null;
  const compatible = storeGateways.filter(
    (gw) => !gw.supportedCurrencies?.length || gw.supportedCurrencies.includes(target.currency)
  );
  const usable = compatible.length > 0 ? compatible : storeGateways;
  if (!usable.some((gw) => gw.code === currentGatewayCode) && usable[0]?.code) {
    return usable[0].code;
  }
  return null;
}

/** Saves buyer email for pending redirect claim or stores unlocked media token locally. */
export function persistStoreCheckoutBrowserState(params: {
  pending?: boolean;
  checkoutUrl?: string;
  claimRef?: string;
  buyerEmail: string;
  entitlementToken?: string;
  productId: string;
}) {
  if (typeof window === "undefined") return false;
  if (params.pending && params.checkoutUrl) {
    if (params.claimRef) window.sessionStorage.setItem(`anlinks_pending_order_${params.claimRef}`, params.buyerEmail);
    window.location.href = params.checkoutUrl;
    return true;
  }
  if (params.entitlementToken) {
    window.localStorage.setItem(`anlinks_media_token_${params.productId}`, params.entitlementToken);
    window.dispatchEvent(new CustomEvent("anlinks-media-unlocked", { detail: { productId: params.productId } }));
  }
  return false;
}
