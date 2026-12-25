import type { LiveSubscriptionPlan } from "@/shared/lib/pricing-calculator";

export interface LivePlanWithMeta extends LiveSubscriptionPlan {
  descriptionAr?: string | null;
  descriptionEn?: string | null;
  badgeAr?: string | null;
  badgeEn?: string | null;
  isPopular?: boolean;
  featuresJson?: unknown;
  quotas?: {
    maxLinks?: number;
    maxSocials?: number;
    allowCustomDomain?: boolean;
    allowRemoveBranding?: boolean;
    allowAdvancedThemes?: boolean;
    allowDetailedAnalytics?: boolean;
    allowPrioritySupport?: boolean;
    customCssAllowed?: boolean;
    allowAppointments?: boolean;
    allowOutgoingWebhooks?: boolean;
    allowAiCopilot?: boolean;
    storeCommissionRate?: number;
  } | null;
}
