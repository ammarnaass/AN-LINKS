import type { EntitlementSource, SubscriptionStatus } from "@/shared/types/subscription.types";

export function getPlanStorageKey(userId?: string | null): string {
  const cleanId = typeof userId === "string" && userId.trim() ? userId.trim() : "guest";
  return `an_dashboard_plan_cache_${cleanId}`;
}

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

let memoryPlanUserId: string | null = null;
let memoryPlan: DashboardPlanData | null = null;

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

/** Clears both in-memory plan cache and browser localStorage keys so fresh entitlements reload cleanly. */
export function clearCachedDashboardPlan(userId?: string | null): void {
  const activeKey = memoryPlanUserId && memoryPlanUserId !== "__override__" ? memoryPlanUserId : null;
  memoryPlan = null;
  memoryPlanUserId = null;
  if (typeof window !== "undefined") {
    try {
      if (userId !== undefined) {
        localStorage.removeItem(getPlanStorageKey(userId));
      } else {
        if (activeKey) localStorage.removeItem(activeKey);
        for (let i = localStorage.length - 1; i >= 0; i--) {
          const k = localStorage.key(i);
          if (k && k.startsWith("an_dashboard_plan_cache_")) {
            localStorage.removeItem(k);
          }
        }
      }
    } catch {
      // ignore storage errors
    }
  }
}

export function hasValidCachedDashboardPlan(userId?: string | null): boolean {
  return Boolean(
    memoryPlan &&
      (memoryPlanUserId === getPlanStorageKey(userId) ||
        (process.env.NODE_ENV === "test" && memoryPlanUserId === "__override__"))
  );
}

export function getCachedDashboardPlan(userId?: string | null): DashboardPlanData {
  const key = getPlanStorageKey(userId);
  const allowOverride = process.env.NODE_ENV === "test" && memoryPlanUserId === "__override__";
  if (memoryPlan && (memoryPlanUserId === key || allowOverride)) {
    return memoryPlan;
  }
  if (typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        memoryPlan = JSON.parse(raw);
        memoryPlanUserId = key;
        return memoryPlan as DashboardPlanData;
      }
    } catch {
      // ignore storage access errors
    }
  }
  return DEFAULT_PLAN;
}

export function setCachedDashboardPlan(data: DashboardPlanData, userId?: string | null): void {
  const key = getPlanStorageKey(userId);
  memoryPlan = data;
  memoryPlanUserId = typeof userId === "undefined" ? "__override__" : key;
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch {
      // ignore storage access errors
    }
  }
}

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
