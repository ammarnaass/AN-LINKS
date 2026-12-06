import { PlanPriceEntry } from "@/features/subscriptions/utils/pricing-calculator";

export interface PricingPlan {
  id: string;
  name: string;
  tag: string;
  priceMonthly: number;
  priceYearly: number;
  priceYearlyTotal?: number;
  prices?: PlanPriceEntry[];
  description: string;
  features: string[];
  isPopular?: boolean;
  ctaText: string;
  ctaLink: string;
}

export interface PricingComparisonRow {
  category: string;
  feature: string;
  free: boolean | string;
  creator?: boolean | string;
  pro: boolean | string;
  agency: boolean | string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

