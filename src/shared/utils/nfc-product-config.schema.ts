import type {
  NfcProductCarrierCode,
  NfcProductConfig,
  NfcProductMaterialKey,
  NfcProductOrientationKey,
  NfcProductShapeKey,
} from "../types/nfc-product-config.types";
import { DEFAULT_NFC_PRODUCT_CONFIG } from "./nfc-product-config.defaults";
import {
  cleanStr,
  inRange,
  validateNfcBulkTiers,
  validateNfcCarriers,
  validateNfcCountries,
  validateNfcMaterials,
} from "./nfc-product-config.validators";

const MATERIAL_KEYS: NfcProductMaterialKey[] = [
  "matte_black", "pearl_minimal", "brushed_metal", "emerald_glass", "royal_gold", "custom",
];
const SHAPE_KEYS = new Set<NfcProductShapeKey>(["rounded", "pill", "sharp"]);
const ORIENT_KEYS = new Set<NfcProductOrientationKey>(["horizontal", "vertical"]);
const CARRIER_KEYS: NfcProductCarrierCode[] = ["SMSA", "ARAMEX", "SPL"];

export { DEFAULT_NFC_PRODUCT_CONFIG, CARRIER_KEYS, MATERIAL_KEYS };

export function validateNfcProductConfigInput(
  raw: unknown
): { valid: true; config: NfcProductConfig } | { valid: false; error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { valid: false, error: "Invalid product configuration payload" };
  }
  const src = raw as Record<string, unknown>;
  const refCurr = cleanStr(src.referenceCurrency, DEFAULT_NFC_PRODUCT_CONFIG.referenceCurrency, 6).toUpperCase();
  if (!/^[A-Z]{3,4}$/.test(refCurr)) return { valid: false, error: "Invalid reference currency code" };

  const baseCardPrice = inRange(src.baseCardPrice, 1, 50000);
  if (baseCardPrice === null) return { valid: false, error: "baseCardPrice must be between 1 and 50000" };

  const minQ = inRange(src.minQuantity, 1, 500);
  const maxQ = inRange(src.maxQuantity, 1, 500);
  if (minQ === null || maxQ === null || Math.round(minQ) > Math.round(maxQ)) {
    return { valid: false, error: "Quantity bounds must satisfy 1 <= minQuantity <= maxQuantity <= 500" };
  }
  const minQuantity = Math.round(minQ);
  const maxQuantity = Math.round(maxQ);

  const allowedShapes = Array.isArray(src.allowedShapes)
    ? Array.from(new Set(src.allowedShapes.filter((s): s is NfcProductShapeKey => SHAPE_KEYS.has(s as NfcProductShapeKey))))
    : [];
  if (allowedShapes.length === 0) return { valid: false, error: "At least one card shape must be enabled" };

  const allowedOrientations = Array.isArray(src.allowedOrientations)
    ? Array.from(new Set(src.allowedOrientations.filter((o): o is NfcProductOrientationKey => ORIENT_KEYS.has(o as NfcProductOrientationKey))))
    : [];
  if (allowedOrientations.length === 0) return { valid: false, error: "At least one orientation must be enabled" };

  const mats = validateNfcMaterials(Array.isArray(src.materials) ? (src.materials as Record<string, unknown>[]) : []);
  if (!mats.ok) return { valid: false, error: mats.error };

  const tiers = validateNfcBulkTiers(Array.isArray(src.bulkTiers) ? (src.bulkTiers as Record<string, unknown>[]) : [], maxQuantity);
  if (!tiers.ok) return { valid: false, error: tiers.error };

  const carriers = validateNfcCarriers(Array.isArray(src.carriers) ? (src.carriers as Record<string, unknown>[]) : []);
  if (!carriers.ok) return { valid: false, error: carriers.error };

  const countries = validateNfcCountries(Array.isArray(src.countries) ? (src.countries as Record<string, unknown>[]) : []);
  if (!countries.ok) return { valid: false, error: countries.error };

  return {
    valid: true,
    config: {
      isOrderingEnabled: typeof src.isOrderingEnabled === "boolean" ? src.isOrderingEnabled : true,
      titleAr: cleanStr(src.titleAr, DEFAULT_NFC_PRODUCT_CONFIG.titleAr, 120),
      titleEn: cleanStr(src.titleEn, DEFAULT_NFC_PRODUCT_CONFIG.titleEn, 120),
      titleFr: cleanStr(src.titleFr, DEFAULT_NFC_PRODUCT_CONFIG.titleFr, 120),
      subtitleAr: cleanStr(src.subtitleAr, DEFAULT_NFC_PRODUCT_CONFIG.subtitleAr, 220),
      subtitleEn: cleanStr(src.subtitleEn, DEFAULT_NFC_PRODUCT_CONFIG.subtitleEn, 220),
      subtitleFr: cleanStr(src.subtitleFr, DEFAULT_NFC_PRODUCT_CONFIG.subtitleFr, 220),
      referenceCurrency: refCurr,
      baseCardPrice: Math.round(baseCardPrice * 100) / 100,
      minQuantity,
      maxQuantity,
      allowedShapes,
      allowedOrientations,
      materials: mats.materials,
      bulkTiers: tiers.bulkTiers,
      carriers: carriers.carriers,
      countries: countries.countries,
    },
  };
}

export function resolveNfcProductConfig(raw: unknown): NfcProductConfig {
  try {
    const res = validateNfcProductConfigInput(raw);
    if (res.valid) return res.config;
  } catch {
    // Fall back safely when raw DB JSON is partially invalid
  }
  return structuredClone(DEFAULT_NFC_PRODUCT_CONFIG);
}

export function getBulkDiscountFromConfig(quantity: number, config: NfcProductConfig): number {
  let best = 0;
  for (const tier of config.bulkTiers) {
    if (quantity >= tier.minQuantity && tier.discountPercent > best) best = tier.discountPercent;
  }
  return best;
}

export function clampQuantityFromConfig(raw: unknown, config: NfcProductConfig): number {
  const n = typeof raw === "number" && Number.isFinite(raw) ? Math.round(raw) : typeof raw === "string" && /^\d+$/.test(raw.trim()) ? Number.parseInt(raw.trim(), 10) : config.minQuantity;
  return Math.min(config.maxQuantity, Math.max(config.minQuantity, n));
}

export function computeNfcConfigVersion(config: NfcProductConfig): string {
  const str = JSON.stringify(config);
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `cfg_${(hash >>> 0).toString(16)}`;
}
