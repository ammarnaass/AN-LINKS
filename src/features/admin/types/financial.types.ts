import type { LocalizedFeaturesJson } from "@/shared/types/subscription.types";
import type { AdminPlanPriceItem, AdminPlanQuotaConfig } from "./financial-catalog.types";

export * from "./financial-catalog.types";
export * from "./subscription-mgmt.types";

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
  page?: number;
  limit?: number;
  status?: string;
  gateway?: string;
  search?: string;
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
  items: AdminTransactionItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface InvoiceRefundResult {
  success: boolean;
  invoiceId: string;
  status: string;
  refundedAmount?: number;
  message?: string;
}
