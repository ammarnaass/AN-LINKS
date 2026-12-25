import type { NfcProductConfig } from "@/shared/types/nfc-product-config.types";
import {
  clampQuantityFromConfig,
  DEFAULT_NFC_PRODUCT_CONFIG,
  getBulkDiscountFromConfig,
} from "@/shared/utils/nfc-product-config.schema";
import type { NfcCardMaterial } from "../types/nfc.types";

/** Static fallback map kept for standalone unit tests & legacy callers. */
export const MATERIAL_SURCHARGE_SAR: Record<NfcCardMaterial, number> = Object.fromEntries(
  DEFAULT_NFC_PRODUCT_CONFIG.materials.map((m) => [m.key, m.surcharge])
) as Record<NfcCardMaterial, number>;

export function getRegionShippingMultiplier(
  countryCode: string,
  config: NfcProductConfig = DEFAULT_NFC_PRODUCT_CONFIG
): number {
  const upper = (countryCode || "").trim().toUpperCase();
  const found = config.countries.find((c) => c.code === upper);
  if (found) return found.shippingMultiplier;
  return upper === "SA" ? 1 : 1.65;
}

export function getBulkDiscountPercent(
  quantity: number,
  config: NfcProductConfig = DEFAULT_NFC_PRODUCT_CONFIG
): number {
  return getBulkDiscountFromConfig(quantity, config);
}

export function clampOrderQuantity(
  raw: unknown,
  config: NfcProductConfig = DEFAULT_NFC_PRODUCT_CONFIG
): number {
  return clampQuantityFromConfig(raw, config);
}

export function resolveProgrammedUrl(card: {
  targetMode?: string | null;
  customTargetUrl?: string | null;
  nfcTapUrl: string;
}): string {
  if (card.targetMode === "DIRECT_URL" && card.customTargetUrl) {
    const trimmed = card.customTargetUrl.trim();
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    if (trimmed.startsWith("/")) {
      return `${new URL(card.nfcTapUrl).origin}${trimmed}`;
    }
  }
  return card.nfcTapUrl;
}
