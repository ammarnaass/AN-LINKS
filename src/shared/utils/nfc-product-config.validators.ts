import type {
  NfcBulkDiscountTier,
  NfcCarrierProductConfig,
  NfcCountryProductConfig,
  NfcMaterialProductConfig,
} from "../types/nfc-product-config.types";
import { DEFAULT_NFC_PRODUCT_CONFIG } from "./nfc-product-config.defaults";

export function cleanStr(val: unknown, fallback: string, maxLen = 140): string {
  return typeof val === "string" && val.trim() ? val.trim().slice(0, maxLen) : fallback;
}

export function inRange(val: unknown, min: number, max: number): number | null {
  return typeof val === "number" && Number.isFinite(val) && val >= min && val <= max ? val : null;
}

export function isValidTrackingBaseUrl(raw: string): boolean {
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

export function validateNfcMaterials(
  rawMats: Record<string, unknown>[]
): { ok: true; materials: NfcMaterialProductConfig[] } | { ok: false; error: string } {
  const materials: NfcMaterialProductConfig[] = [];
  for (const def of DEFAULT_NFC_PRODUCT_CONFIG.materials) {
    const found = rawMats.find((m) => m && m.key === def.key);
    if (!found) {
      materials.push({ ...def });
      continue;
    }
    const surcharge = inRange(found.surcharge, 0, 50000);
    if (surcharge === null) return { ok: false, error: `Invalid surcharge for material ${def.key}` };
    materials.push({
      key: def.key,
      isEnabled: typeof found.isEnabled === "boolean" ? found.isEnabled : def.isEnabled,
      surcharge: Math.round(surcharge * 100) / 100,
      labelAr: cleanStr(found.labelAr, def.labelAr, 80),
      labelEn: cleanStr(found.labelEn, def.labelEn, 80),
      labelFr: cleanStr(found.labelFr, def.labelFr, 80),
    });
  }
  if (!materials.some((m) => m.isEnabled)) return { ok: false, error: "At least one material must stay enabled" };
  return { ok: true, materials };
}

export function validateNfcBulkTiers(
  rawTiers: Record<string, unknown>[],
  maxQuantity: number
): { ok: true; bulkTiers: NfcBulkDiscountTier[] } | { ok: false; error: string } {
  if (rawTiers.length > 20) return { ok: false, error: "Too many bulk discount tiers (max 20)" };
  const bulkTiers: NfcBulkDiscountTier[] = [];
  for (const row of rawTiers) {
    const mq = inRange(row?.minQuantity, 2, maxQuantity);
    const pct = inRange(row?.discountPercent, 1, 90);
    if (mq === null || pct === null) return { ok: false, error: "Bulk tier minQuantity/discountPercent out of bounds" };
    bulkTiers.push({ minQuantity: Math.round(mq), discountPercent: Math.round(pct * 100) / 100 });
  }
  bulkTiers.sort((a, b) => a.minQuantity - b.minQuantity);
  for (let i = 1; i < bulkTiers.length; i++) {
    if (bulkTiers[i].minQuantity <= bulkTiers[i - 1].minQuantity || bulkTiers[i].discountPercent <= bulkTiers[i - 1].discountPercent) {
      return { ok: false, error: "Bulk tiers must have strictly increasing quantities and discounts" };
    }
  }
  return { ok: true, bulkTiers };
}

export function validateNfcCarriers(
  rawCarriers: Record<string, unknown>[]
): { ok: true; carriers: NfcCarrierProductConfig[] } | { ok: false; error: string } {
  const carriers: NfcCarrierProductConfig[] = [];
  for (const def of DEFAULT_NFC_PRODUCT_CONFIG.carriers) {
    const found = rawCarriers.find((c) => c && c.code === def.code);
    if (!found) {
      carriers.push({ ...def });
      continue;
    }
    const cost = inRange(found.cost, 0, 10000);
    if (cost === null) return { ok: false, error: `Invalid cost for carrier ${def.code}` };
    const tUrl = typeof found.trackingBaseUrl === "string" ? found.trackingBaseUrl.trim() : "";
    if (!isValidTrackingBaseUrl(tUrl)) return { ok: false, error: `Invalid trackingBaseUrl for ${def.code}` };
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
  if (!carriers.some((c) => c.isEnabled)) return { ok: false, error: "At least one shipping carrier must stay enabled" };
  return { ok: true, carriers };
}

export function validateNfcCountries(
  rawCountries: Record<string, unknown>[]
): { ok: true; countries: NfcCountryProductConfig[] } | { ok: false; error: string } {
  const countries: NfcCountryProductConfig[] = [];
  for (const def of DEFAULT_NFC_PRODUCT_CONFIG.countries) {
    const found = rawCountries.find((c) => c && String(c.code || "").toUpperCase() === def.code);
    if (!found) {
      countries.push({ ...def });
      continue;
    }
    const mult = inRange(found.shippingMultiplier, 0, 20);
    if (mult === null) return { ok: false, error: `Invalid shipping multiplier for ${def.code}` };
    countries.push({
      code: def.code,
      isEnabled: typeof found.isEnabled === "boolean" ? found.isEnabled : def.isEnabled,
      labelAr: cleanStr(found.labelAr, def.labelAr, 80),
      labelEn: cleanStr(found.labelEn, def.labelEn, 80),
      labelFr: cleanStr(found.labelFr, def.labelFr, 80),
      shippingMultiplier: Math.round(mult * 100) / 100,
    });
  }
  if (!countries.some((c) => c.isEnabled)) return { ok: false, error: "At least one shipping country must stay enabled" };
  return { ok: true, countries };
}
