import type { GatewayId } from "./gateway.types";
import type { LocalizedFeaturesJson } from "@/shared/types/subscription.types";

export interface AdminPlanPriceItem {
  id?: string;
  currency: string;
  billingCycle: "MONTHLY" | "YEARLY" | "LIFETIME";
  amount: number;
  originalAmount?: number | null;
  isActive: boolean;
}

export interface AdminPlanQuotaConfig {
  maxLinks: number;
  maxSocials?: number;
  allowCustomDomain: boolean;
  allowRemoveBranding: boolean;
  allowAdvancedThemes: boolean;
  allowDetailedAnalytics: boolean;
  allowPrioritySupport: boolean;
  customCssAllowed: boolean;
  storeCommissionRate: number;
  allowAppointments?: boolean;
  allowOutgoingWebhooks?: boolean;
  allowAiCopilot?: boolean;
}

export interface AdminSubscriptionPlanItem {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  descriptionAr?: string | null;
  descriptionEn?: string | null;
  badgeAr?: string | null;
  badgeEn?: string | null;
  isPopular?: boolean;
  featuresJson?: LocalizedFeaturesJson | null;
  isActive: boolean;
  sortOrder: number;
  prices: AdminPlanPriceItem[];
  quotas: AdminPlanQuotaConfig;
  subscribersCount?: number;
}

export interface AdminGatewayDetails {
  id: string;
  code: GatewayId | string;
  nameAr: string;
  nameEn: string;
  category: "NATIONAL" | "INTERNATIONAL" | "BNPL" | "WALLET";
  isEnabled: boolean;
  isTestMode: boolean;
  publishableKey: string | null;
  hasSecretKey: boolean;
  hasWebhookSecret: boolean;
  feePercentage: number;
  feeFixed: number;
  feeFixedCurrency?: string;
  supportedCurrencies: string[];
  sortOrder: number;
  updatedAt: string;
}

export interface AdminCurrencyItem {
  code: string;
  nameAr: string;
  nameEn?: string | null;
  symbol: string;
  symbolEn?: string | null;
  decimals: number;
  exchangeRateToUSD: number;
  isBaseCurrency: boolean;
  isActive: boolean;
  isRateLocked: boolean;
  fxRateSource: string;
  fxRateUpdatedAt?: string | null;
  autoDetectCountries: string[];
  updatedAt: string;
}

export interface AdminCouponItem {
  id: string;
  code: string;
  descriptionAr?: string | null;
  discountType: "PERCENTAGE" | "FIXED_AMOUNT";
  discountValue: number;
  currency?: string | null;
  maxUses?: number | null;
  usedCount: number;
  maxUsesPerUser: number;
  validFrom: string;
  validUntil?: string | null;
  isActive: boolean;
  applicablePlanSlugs: string[];
  createdAt: string;
}

export interface PlanPricingTier {
  id: string;
  name: string;
  price: number;
  currency: string;
  billingCycle: "MONTHLY" | "YEARLY" | "LIFETIME";
  features?: string[];
}
