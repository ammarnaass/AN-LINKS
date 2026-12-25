import type { EntitlementSource, SubscriptionStatus } from "@/shared/types/subscription.types";

export interface DashboardPlanQuotas {
  linksUsed: number;
  linksMax: number;
  socialsUsed?: number;
  socialsMax?: number;
  customDomain: boolean;
  removeBranding: boolean;
  allowAppointments?: boolean;
  storeCommissionRate?: number;
}

export interface DashboardPlanData {
  planName: string;
  planNameEn?: string | null;
  planSlug: string;
  isSubscribed: boolean;
  effectiveSource?: EntitlementSource;
  status?: SubscriptionStatus;
  billingCycle: string;
  badgeAr?: string | null;
  badgeEn?: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd?: boolean;
  amountPaid: number;
  currency: string;
  quotas: DashboardPlanQuotas;
}

export const DEFAULT_PLAN: DashboardPlanData = {
  planName: "الباقة المجانية",
  planNameEn: "Free",
  planSlug: "free",
  isSubscribed: false,
  effectiveSource: "FREE",
  status: "FREE",
  billingCycle: "MONTHLY",
  badgeAr: null,
  badgeEn: null,
  currentPeriodEnd: null,
  cancelAtPeriodEnd: false,
  amountPaid: 0,
  currency: "USD",
  quotas: {
    linksUsed: 0,
    linksMax: 15,
    socialsUsed: 0,
    socialsMax: 4,
    customDomain: false,
    removeBranding: false,
    allowAppointments: false,
    storeCommissionRate: 5.0,
  },
};

/** Maps live /api/settings/subscription snapshot DTO into DashboardPlanData. */
export function mapSubscriptionToDashboardPlan(sub: {
  isSubscribed?: boolean;
  effectiveSource?: EntitlementSource;
  status?: SubscriptionStatus;
  billingCycle?: string;
  currentPeriodEnd?: string | null;
  cancelAtPeriodEnd?: boolean;
  amountPaid?: number;
  currency?: string;
  plan?: { slug?: string; nameAr?: string; nameEn?: string | null; badgeAr?: string | null; badgeEn?: string | null } | null;
  quotas?: {
    links?: { used?: number; max?: number };
    socials?: { used?: number; max?: number };
    customDomain?: boolean;
    removeBranding?: boolean;
    allowAppointments?: boolean;
    storeCommissionRate?: number;
  } | null;
}): DashboardPlanData {
  const plan = sub.plan;
  const isSub = Boolean(sub.isSubscribed);
  const quotas = sub.quotas;
  return {
    planName: plan?.nameAr || (isSub ? "باقة مدفوعة" : "الباقة المجانية"),
    planNameEn: plan?.nameEn || (isSub ? "Paid Plan" : "Free"),
    planSlug: (plan?.slug || (isSub ? "pro" : "free")).toLowerCase(),
    isSubscribed: isSub,
    effectiveSource: sub.effectiveSource || (isSub ? "GATEWAY" : "FREE"),
    status: sub.status || (isSub ? "ACTIVE" : "FREE"),
    billingCycle: sub.billingCycle || "MONTHLY",
    badgeAr: plan?.badgeAr || null,
    badgeEn: plan?.badgeEn || null,
    currentPeriodEnd: sub.currentPeriodEnd || null,
    cancelAtPeriodEnd: Boolean(sub.cancelAtPeriodEnd),
    amountPaid: sub.amountPaid || 0,
    currency: sub.currency || "USD",
    quotas: {
      linksUsed: quotas?.links?.used ?? 0,
      linksMax: quotas?.links?.max ?? 15,
      socialsUsed: quotas?.socials?.used ?? 0,
      socialsMax: quotas?.socials?.max ?? 4,
      customDomain: Boolean(quotas?.customDomain),
      removeBranding: Boolean(quotas?.removeBranding),
      allowAppointments: Boolean(quotas?.allowAppointments),
      storeCommissionRate:
        typeof quotas?.storeCommissionRate === "number" ? quotas.storeCommissionRate : 5.0,
    },
  };
}
