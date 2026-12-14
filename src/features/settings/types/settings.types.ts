export type SettingsTab =
  | "profile"
  | "subscription"
  | "payouts"
  | "ai-webhooks"
  | "security"
  | "danger";

export interface ProfileSettingsData {
  displayName: string;
  username: string;
  email: string;
  phone: string;
  bio: string;
  seoIndexing: boolean;
}

export interface PasswordChangeResult {
  valid: boolean;
  error?: string;
}

export type ProductTypeOption =
  | "DIGITAL"
  | "TIP"
  | "LOCKED_MEDIA"
  | "COURSE"
  | "MEMBERSHIP"
  | "LEAD_MAGNET"
  | "BUNDLE";

export interface VaultUploadMeta {
  vaultAssetKey: string;
  vaultFileName: string;
  vaultContentType: string;
}

export interface MarketingFormState {
  isScarcityActive: boolean;
  flashSalePrice: string;
  flashSaleHours: string;
  stockLimit: string;
  isOrderBumpActive: boolean;
  orderBumpProductId: string;
  bumpPrice: string;
  bumpHeadline: string;
  pppEnabled: boolean;
}

export interface AiQuotaSummaryInfo {
  model: string;
  allowed: boolean;
  planName: string;
  dailyUsed: number;
  dailyLimit: number;
}

export interface DigitalProductListEntry {
  id: string;
  title: string;
  price: number;
  currency: string;
  productType: string;
  salesCount: number;
  isActive?: boolean;
}

export interface CreatorCouponItem {
  id: string;
  code: string;
  discountType: string;
  discountValue: number;
  maxUses: number | null;
  usedCount: number;
  isActive: boolean;
}

