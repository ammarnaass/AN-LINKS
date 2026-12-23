import type {
  NfcBulkDiscountTier,
  NfcCarrierProductConfig,
  NfcCountryProductConfig,
  NfcMaterialProductConfig,
  NfcProductCarrierCode,
  NfcProductConfig,
  NfcProductMaterialKey,
  NfcProductOrientationKey,
  NfcProductShapeKey,
} from "../types/nfc-product-config.types";
import { DEFAULT_NFC_PRODUCT_CONFIG } from "./nfc-product-config.defaults";

const MATERIAL_KEYS: NfcProductMaterialKey[] = [
  "matte_black", "pearl_minimal", "brushed_metal", "emerald_glass", "royal_gold", "custom",
];
const SHAPE_KEYS = new Set<NfcProductShapeKey>(["rounded", "pill", "sharp"]);
const ORIENT_KEYS = new Set<NfcProductOrientationKey>(["horizontal", "vertical"]);
const CARRIER_KEYS: NfcProductCarrierCode[] = ["SMSA", "ARAMEX", "SPL"];

export { DEFAULT_NFC_PRODUCT_CONFIG };

function cleanStr(val: unknown, fallback: string, maxLen = 140): string {
  return typeof val === "string" && val.trim() ? val.trim().slice(0, maxLen) : fallback;
}

function inRange(val: unknown, min: number, max: number): number | null {
  return typeof val === "number" && Number.isFinite(val) && val >= min && val <= max ? val : null;
}

function isValidTrackingBaseUrl(raw: string): boolean {
  if (!raw) return true;
  if (raw.length > 300) return false;
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" || u.username || u.password) return false;
    const h = u.hostname.toLowerCase();
    return h !== "localhost" && !h.startsWith("127.") && !h.startsWith("10.") && !h.startsWith("192.168.");
  } catch {
    return false;
  }
}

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

  const rawMats = Array.isArray(src.materials) ? (src.materials as Record<string, unknown>[]) : [];
  const materials: NfcMaterialProductConfig[] = [];
  for (const def of DEFAULT_NFC_PRODUCT_CONFIG.materials) {
    const found = rawMats.find((m) => m && m.key === def.key);
    if (!found) {
      materials.push({ ...def });
      continue;
    }
    const surcharge = inRange(found.surcharge, 0, 50000);
    if (surcharge === null) return { valid: false, error: `Invalid surcharge for material ${def.key}` };
    materials.push({
      key: def.key,
      isEnabled: typeof found.isEnabled === "boolean" ? found.isEnabled : def.isEnabled,
      surcharge: Math.round(surcharge * 100) / 100,
      labelAr: cleanStr(found.labelAr, def.labelAr, 80),
      labelEn: cleanStr(found.labelEn, def.labelEn, 80),
      labelFr: cleanStr(found.labelFr, def.labelFr, 80),
    });
  }
  if (!materials.some((m) => m.isEnabled)) return { valid: false, error: "At least one material must stay enabled" };

  const rawTiers = Array.isArray(src.bulkTiers) ? (src.bulkTiers as Record<string, unknown>[]) : [];
  if (rawTiers.length > 20) return { valid: false, error: "Too many bulk discount tiers (max 20)" };
  const bulkTiers: NfcBulkDiscountTier[] = [];
  for (const row of rawTiers) {
    const mq = inRange(row?.minQuantity, 2, maxQuantity);
    const pct = inRange(row?.discountPercent, 1, 90);
    if (mq === null || pct === null) return { valid: false, error: "Bulk tier minQuantity/discountPercent out of bounds" };
    bulkTiers.push({ minQuantity: Math.round(mq), discountPercent: Math.round(pct * 100) / 100 });
  }
  bulkTiers.sort((a, b) => a.minQuantity - b.minQuantity);
  for (let i = 1; i < bulkTiers.length; i++) {
    if (bulkTiers[i].minQuantity <= bulkTiers[i - 1].minQuantity || bulkTiers[i].discountPercent <= bulkTiers[i - 1].discountPercent) {
      return { valid: false, error: "Bulk tiers must have strictly increasing quantities and discounts" };
    }
  }

  const rawCarriers = Array.isArray(src.carriers) ? (src.carriers as Record<string, unknown>[]) : [];
  const carriers: NfcCarrierProductConfig[] = [];
  for (const def of DEFAULT_NFC_PRODUCT_CONFIG.carriers) {
    const found = rawCarriers.find((c) => c && c.code === def.code);
    if (!found) {
      carriers.push({ ...def });
      continue;
    }
    const cost = inRange(found.cost, 0, 10000);
    if (cost === null) return { valid: false, error: `Invalid cost for carrier ${def.code}` };
    const tUrl = typeof found.trackingBaseUrl === "string" ? found.trackingBaseUrl.trim() : "";
    if (!isValidTrackingBaseUrl(tUrl)) return { valid: false, error: `Invalid trackingBaseUrl for ${def.code}` };
    carriers.push({
      code: def.code,
      isEnabled: typeof found.isEnabled === "boolean" ? found.isEnabled : def.isEnabled,
      nameAr: cleanStr(found.nameAr, def.nameAr, 80),
      nameEn: cleanStr(found.nameEn, def.nameEn, 80),
      nameFr: cleanStr(found.nameFr, def.nameFr, 80),
      cost: Math.round(cost * 100) / 100,
      estimatedDaysAr: cleanStr(found.estimatedDaysAr, def.estimatedDaysAr, 60),
      estimatedDaysEn: cleanStr(found.estimatedDaysEn, def.estimatedDaysEn, 60),
      estimatedDaysFr: cleanStr(found.estimatedDaysFr, def.estimatedDaysFr, 60),
      trackingBaseUrl: tUrl,
    });
  }
  if (!carriers.some((c) => c.isEnabled)) return { valid: false, error: "At least one shipping carrier must stay enabled" };

  const rawCountries = Array.isArray(src.countries) ? (src.countries as Record<string, unknown>[]) : [];
  const countries: NfcCountryProductConfig[] = [];
  for (const def of DEFAULT_NFC_PRODUCT_CONFIG.countries) {
    const found = rawCountries.find((c) => c && String(c.code || "").toUpperCase() === def.code);
    if (!found) {
      countries.push({ ...def });
      continue;
    }
    const mult = inRange(found.shippingMultiplier, 0, 20);
    if (mult === null) return { valid: false, error: `Invalid shipping multiplier for ${def.code}` };
    countries.push({
      code: def.code,
      isEnabled: typeof found.isEnabled === "boolean" ? found.isEnabled : def.isEnabled,
      labelAr: cleanStr(found.labelAr, def.labelAr, 80),
      labelEn: cleanStr(found.labelEn, def.labelEn, 80),
      labelFr: cleanStr(found.labelFr, def.labelFr, 80),
      shippingMultiplier: Math.round(mult * 100) / 100,
    });
  }
  if (!countries.some((c) => c.isEnabled)) return { valid: false, error: "At least one shipping country must stay enabled" };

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
      materials,
      bulkTiers,
      carriers,
      countries,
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

export { CARRIER_KEYS, MATERIAL_KEYS };
