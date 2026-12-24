export type BillingCycle = "MONTHLY" | "YEARLY" | "LIFETIME";

export type AdminGrantBillingCycle = BillingCycle | "CUSTOM";

export type SubscriptionStatus =
  | "ACTIVE"
  | "TRIAL"
  | "PAST_DUE"
  | "CANCELED"
  | "EXPIRED"
  | "FREE";

export type AdminGrantStatus = "ACTIVE" | "EXPIRED" | "REVOKED";

export type EntitlementSource =
  | "ADMIN_GRANT"
  | "GATEWAY"
  | "MANUAL_ADMIN"
  | "FREE";

export const UNLIMITED_QUOTA_THRESHOLD = 9999;

export const PROTECTED_PLAN_SLUGS = ["free", "pro", "business"] as const;

export interface LocalizedFeaturesJson {
  ar: string[];
  en: string[];
  fr?: string[];
}

export interface PlanQuotaConfig {
  maxLinks: number;
  maxSocials: number;
  allowCustomDomain: boolean;
  allowRemoveBranding: boolean;
  allowAdvancedThemes: boolean;
  allowDetailedAnalytics: boolean;
  allowPrioritySupport: boolean;
  customCssAllowed: boolean;
  storeCommissionRate: number;
  allowAppointments: boolean;
  allowOutgoingWebhooks: boolean;
  allowAiCopilot: boolean;
}

/** Returns true when a numeric quota represents an unlimited allowance (<= 0 or >= 9999). */
export function isUnlimitedQuota(value: number | null | undefined): boolean {
  if (typeof value !== "number" || !Number.isFinite(value)) return false;
  return value <= 0 || value >= UNLIMITED_QUOTA_THRESHOLD;
}

/** Normalizes localized feature bullet arrays from a JSON column on SubscriptionPlan. */
export function normalizeLocalizedFeaturesJson(raw: unknown): LocalizedFeaturesJson {
  if (!raw || typeof raw !== "object") {
    return { ar: [], en: [], fr: [] };
  }
  const obj = raw as Record<string, unknown>;
  const clean = (val: unknown): string[] =>
    Array.isArray(val)
      ? val.map((item) => (typeof item === "string" ? item.trim() : "")).filter(Boolean)
      : [];
  return {
    ar: clean(obj.ar),
    en: clean(obj.en),
    fr: clean(obj.fr),
  };
}
