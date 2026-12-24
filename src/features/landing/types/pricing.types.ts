import type { PricingPlan } from "@/shared/constants/pricing-plans";

export type { PricingPlan };

export interface PricingComparisonRow {
  category: string;
  feature: string;
  free: boolean | string;
  pro: boolean | string;
  business?: boolean | string;
  agency?: boolean | string;
  creator?: boolean | string;
}

export interface FaqItem {
  question: string;
  answer: string;
}
