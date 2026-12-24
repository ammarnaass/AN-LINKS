import type { GatewayId } from "./system.types";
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

export interface UpdateGatewayInput {
  id: string;
  isEnabled?: boolean;
  isTestMode?: boolean;
  publishableKey?: string;
  secretKey?: string;
  webhookSecret?: string;
  feePercentage?: number;
  feeFixed?: number;
  feeFixedCurrency?: string;
  supportedCurrencies?: string[];
}

export interface UpsertPlanInput {
  id?: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  descriptionAr?: string;
  descriptionEn?: string;
  badgeAr?: string;
  badgeEn?: string;
  isPopular?: boolean;
  featuresJson?: LocalizedFeaturesJson;
  isActive?: boolean;
  sortOrder?: number;
  prices?: AdminPlanPriceItem[];
  replacePriceOverrides?: boolean;
  quotas?: Partial<AdminPlanQuotaConfig>;
}

export interface UpsertQuotaInput extends Partial<AdminPlanQuotaConfig> { planId?: string; }

export interface UpdateCurrencyInput {
  code: string;
  nameAr?: string;
  nameEn?: string;
  symbol?: string;
  symbolEn?: string;
  decimals?: number;
  exchangeRateToUSD?: number;
  isActive?: boolean;
  isRateLocked?: boolean;
  autoDetectCountries?: string[];
  isBaseCurrency?: boolean;
}

export interface CreateCurrencyInput {
  code: string;
  nameAr: string;
  nameEn?: string;
  symbol: string;
  symbolEn?: string;
  decimals?: number;
  exchangeRateToUSD: number;
  isActive?: boolean;
  isBaseCurrency?: boolean;
  isRateLocked?: boolean;
  autoDetectCountries?: string[];
}

export interface SyncRatesResult {
  success: boolean;
  provider: string;
  fetchedAt?: string;
  lastUpdatedUtc?: string;
  updatedCount: number;
  updatedCodes?: string[];
  skippedCount?: number;
  skipped?: Array<{ code: string; reason: string; previousRate: number; nextRate?: number }>;
  updatedList?: { code: string; oldRate: number; newRate: number }[];
}

export interface CreateCouponInput {
  code: string;
  descriptionAr?: string;
  discountType: "PERCENTAGE" | "FIXED_AMOUNT";
  discountValue: number;
  currency?: string;
  maxUses?: number;
  maxUsesPerUser?: number;
  validFrom?: string;
  validUntil?: string;
  applicablePlanSlugs?: string[];
}

export interface FinancialOverviewStats {
  totalGateways: number;
  activeGateways: number;
  totalPlans: number;
  totalCurrencies: number;
  totalCoupons: number;
  totalInvoices: number;
  totalRevenue: number;
  reportingCurrency?: string;
}

export interface AdminTransactionsQuery {
  page?: number; limit?: number; status?: string; gateway?: string; search?: string;
}

export interface AdminTransactionItem {
  id: string;
  invoiceNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  amountSubtotal: number;
  discountAmount: number;
  taxAmount: number;
  amountTotal: number;
  currency: string;
  gatewayCode: string;
  gatewayTxId: string | null;
  status: string;
  pdfUrl: string | null;
  createdAt: string;
}

export interface AdminTransactionsResult {
  items: AdminTransactionItem[]; total: number; page: number; limit: number; totalPages: number;
}

export interface InvoiceRefundResult {
  success: boolean; invoiceId: string; status: string; refundedAmount?: number; message?: string;
}

export interface PlanPricingTier {
  id: string; name: string; price: number; currency: string;
  billingCycle: "MONTHLY" | "YEARLY" | "LIFETIME"; features?: string[];
}

export * from "./subscription-mgmt.types";
