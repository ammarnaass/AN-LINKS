import type {
  EntitlementSource,
  PlanQuotaConfig,
  SubscriptionStatus,
} from "../types/subscription.types";

export interface SubscriptionPeriodCandidate {
  status?: string | null;
  billingCycle?: string | null;
  currentPeriodEnd?: Date | string | null;
}

export interface EffectiveEntitlementPlan {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  badgeAr: string | null;
  badgeEn?: string | null;
  sortOrder?: number;
}

export interface EffectiveEntitlementResult {
  isSubscribed: boolean;
  effectiveSource: EntitlementSource;
  status: SubscriptionStatus;
  billingCycle: string;
  currency: string;
  amountPaid: number;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  plan: EffectiveEntitlementPlan;
  quotas: PlanQuotaConfig;
  grantId?: string | null;
  grantReason?: string | null;
  gatewayCode?: string | null;
  gatewaySubscriptionId?: string | null;
}

export const DEFAULT_FREE_QUOTAS: PlanQuotaConfig = {
  maxLinks: 15,
  maxSocials: 4,
  allowCustomDomain: false,
  allowRemoveBranding: false,
  allowAdvancedThemes: false,
  allowDetailedAnalytics: false,
  allowPrioritySupport: false,
  customCssAllowed: false,
  storeCommissionRate: 5.0,
  allowAppointments: false,
  allowOutgoingWebhooks: false,
  allowAiCopilot: false,
};

/** Returns true if a subscription row is ACTIVE/TRIAL and not past its validity window. */
export function hasValidSubscriptionPeriod(
  sub: SubscriptionPeriodCandidate | null | undefined,
  now: Date = new Date()
): boolean {
  if (!sub) return false;
  const status = String(sub.status || "").toUpperCase();
  if (status !== "ACTIVE" && status !== "TRIAL") return false;
  if (String(sub.billingCycle || "").toUpperCase() === "LIFETIME") return true;
  if (!sub.currentPeriodEnd) return false;
  const end =
    sub.currentPeriodEnd instanceof Date
      ? sub.currentPeriodEnd
      : new Date(sub.currentPeriodEnd);
  return !Number.isNaN(end.getTime()) && end.getTime() > now.getTime();
}

export function isGrantValid(
  grant: { status?: string | null; expiresAt?: Date | string | null } | null | undefined,
  now: Date
): boolean {
  if (!grant || String(grant.status || "").toUpperCase() !== "ACTIVE") return false;
  if (!grant.expiresAt) return true;
  const end = grant.expiresAt instanceof Date ? grant.expiresAt : new Date(grant.expiresAt);
  return !Number.isNaN(end.getTime()) && end.getTime() > now.getTime();
}

export function normalizeEntitlementStatus(raw?: string | null): SubscriptionStatus {
  const upper = String(raw || "").toUpperCase();
  if (
    upper === "ACTIVE" ||
    upper === "TRIAL" ||
    upper === "PAST_DUE" ||
    upper === "CANCELED" ||
    upper === "EXPIRED"
  ) {
    return upper;
  }
  return "FREE";
}

export function mapPlanQuotaConfig(
  quota: Record<string, unknown> | null | undefined,
  defaults: Partial<PlanQuotaConfig> = {}
): PlanQuotaConfig {
  const base = { ...DEFAULT_FREE_QUOTAS, ...defaults };
  if (!quota) return base;
  return {
    maxLinks: typeof quota.maxLinks === "number" ? quota.maxLinks : base.maxLinks,
    maxSocials: typeof quota.maxSocials === "number" ? quota.maxSocials : base.maxSocials,
    allowCustomDomain: Boolean(quota.allowCustomDomain ?? base.allowCustomDomain),
    allowRemoveBranding: Boolean(quota.allowRemoveBranding ?? base.allowRemoveBranding),
    allowAdvancedThemes: Boolean(quota.allowAdvancedThemes ?? base.allowAdvancedThemes),
    allowDetailedAnalytics: Boolean(quota.allowDetailedAnalytics ?? base.allowDetailedAnalytics),
    allowPrioritySupport: Boolean(quota.allowPrioritySupport ?? base.allowPrioritySupport),
    customCssAllowed: Boolean(quota.customCssAllowed ?? base.customCssAllowed),
    storeCommissionRate:
      typeof quota.storeCommissionRate === "number"
        ? quota.storeCommissionRate
        : base.storeCommissionRate,
    allowAppointments: Boolean(quota.allowAppointments ?? base.allowAppointments),
    allowOutgoingWebhooks: Boolean(quota.allowOutgoingWebhooks ?? base.allowOutgoingWebhooks),
    allowAiCopilot: Boolean(quota.allowAiCopilot ?? base.allowAiCopilot),
  };
}
