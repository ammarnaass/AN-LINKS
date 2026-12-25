import type { CurrencyExponent } from "./currency-units";
import type { BillingCycle } from "../types/subscription.types";

export type { BillingCycle };

export interface PlanPriceEntry {
  currency: string;
  billingCycle: string;
  amount: number;
  originalAmount?: number | null;
  isActive?: boolean | null;
}

export interface LiveSubscriptionPlan {
  id?: string;
  slug: string;
  nameAr?: string;
  nameEn?: string | null;
  prices?: PlanPriceEntry[];
}

export interface CurrencyOption {
  code: string;
  symbol: string;
  symbolEn?: string;
  decimals?: CurrencyExponent;
  rate: number;
  isBase?: boolean;
  flag?: string;
}

export interface PublicGatewayOption {
  code: string;
  nameAr?: string;
  nameEn?: string | null;
  category?: string;
  isTestMode?: boolean;
  supportedCurrencies: string[];
}

export interface AppliedCoupon {
  code: string;
  discountType: string;
  discountValue: number;
}

export interface PricingBreakdown {
  subtotal: number;
  discountAmount: number;
  discountedSubtotal: number;
  vatRate: number;
  vatAmount: number;
  totalWithVat: number;
}

export const SUBSCRIPTION_VAT_RATE = 0.15;

export const DEFAULT_CHECKOUT_CURRENCIES: CurrencyOption[] = [
  { code: "USD", symbol: "$", symbolEn: "USD", decimals: 2, rate: 1.0, isBase: true, flag: "🇺🇸" },
  { code: "SAR", symbol: "ر.س", symbolEn: "SAR", decimals: 2, rate: 3.7508, flag: "🇸🇦" },
  { code: "AED", symbol: "د.إ", symbolEn: "AED", decimals: 2, rate: 3.6725, flag: "🇦🇪" },
  { code: "KWD", symbol: "د.ك", symbolEn: "KWD", decimals: 3, rate: 0.3075, flag: "🇰🇼" },
  { code: "EGP", symbol: "ج.م", symbolEn: "EGP", decimals: 2, rate: 50.25, flag: "🇪🇬" },
  { code: "EUR", symbol: "€", symbolEn: "EUR", decimals: 2, rate: 0.955, flag: "🇪🇺" },
];

export const FALLBACK_MONTHLY_USD: Record<string, number> = {
  free: 0,
  pro: 14,
  business: 39,
};
