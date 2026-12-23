export type NfcProductMaterialKey =
  | "matte_black"
  | "pearl_minimal"
  | "brushed_metal"
  | "emerald_glass"
  | "royal_gold"
  | "custom";

export type NfcProductShapeKey = "rounded" | "pill" | "sharp";
export type NfcProductOrientationKey = "horizontal" | "vertical";
export type NfcProductCarrierCode = "SMSA" | "ARAMEX" | "SPL";

export interface NfcMaterialProductConfig {
  key: NfcProductMaterialKey;
  isEnabled: boolean;
  surcharge: number;
  labelAr: string;
  labelEn: string;
  labelFr: string;
}

export interface NfcBulkDiscountTier {
  minQuantity: number;
  discountPercent: number;
}

export interface NfcCarrierProductConfig {
  code: NfcProductCarrierCode;
  isEnabled: boolean;
  nameAr: string;
  nameEn: string;
  nameFr: string;
  cost: number;
  estimatedDaysAr: string;
  estimatedDaysEn: string;
  estimatedDaysFr: string;
  trackingBaseUrl: string;
}

export interface NfcCountryProductConfig {
  code: string;
  isEnabled: boolean;
  labelAr: string;
  labelEn: string;
  labelFr: string;
  shippingMultiplier: number;
}

export interface NfcProductConfig {
  isOrderingEnabled: boolean;
  titleAr: string;
  titleEn: string;
  titleFr: string;
  subtitleAr: string;
  subtitleEn: string;
  subtitleFr: string;
  referenceCurrency: string;
  baseCardPrice: number;
  minQuantity: number;
  maxQuantity: number;
  allowedShapes: NfcProductShapeKey[];
  allowedOrientations: NfcProductOrientationKey[];
  materials: NfcMaterialProductConfig[];
  bulkTiers: NfcBulkDiscountTier[];
  carriers: NfcCarrierProductConfig[];
  countries: NfcCountryProductConfig[];
}

export interface NfcProductConfigResponse {
  config: NfcProductConfig;
  configVersion: string;
  updatedAt: string | null;
  activeCurrencies?: string[];
}
