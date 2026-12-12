"use client";

import { useState, useEffect } from "react";
import { useCurrentUser } from "@/features/auth";
import { fetchDashboardSubscriptionSnapshot } from "../services/dashboard.client";

export function getPlanStorageKey(userId?: string | null): string {
  const cleanId = typeof userId === "string" && userId.trim() ? userId.trim() : "guest";
  return `an_dashboard_plan_cache_${cleanId}`;
}

export interface DashboardPlanQuotas {
  linksUsed: number;
  linksMax: number;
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
  billingCycle: string;
  badgeAr?: string | null;
  currentPeriodEnd: string | null;
  amountPaid: number;
  currency: string;
  quotas: DashboardPlanQuotas;
}

let memoryPlanUserId: string | null = null;
let memoryPlan: DashboardPlanData | null = null;

const DEFAULT_PLAN: DashboardPlanData = {
  planName: "الباقة المجانية",
  planNameEn: "Free Tier",
  planSlug: "free",
  isSubscribed: false,
  billingCycle: "MONTHLY",
  badgeAr: null,
  currentPeriodEnd: null,
  amountPaid: 0,
  currency: "SAR",
  quotas: {
    linksUsed: 0,
    linksMax: 5,
    customDomain: false,
    removeBranding: false,
    allowAppointments: false,
    storeCommissionRate: 10.0,
  },
};

export function clearCachedDashboardPlan(): void {
  memoryPlan = null;
  memoryPlanUserId = null;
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

export function useDashboardPlan() {
  const { user } = useCurrentUser();
  const userId = user?.id || user?.username || null;
  const [planData, setPlanData] = useState<DashboardPlanData>(() => getCachedDashboardPlan(userId));
  const [isLoading, setIsLoading] = useState(
    !memoryPlan ||
      (memoryPlanUserId !== getPlanStorageKey(userId) &&
        !(process.env.NODE_ENV === "test" && memoryPlanUserId === "__override__"))
  );

  useEffect(() => {
    setPlanData(getCachedDashboardPlan(userId));
  }, [userId]);

  useEffect(() => {
    let isMounted = true;
    const scopedUserKey = userId ?? "guest";
    fetchDashboardSubscriptionSnapshot()
      .then(({ ok, data: res }) => {
        if (!isMounted || !ok || !res) return;
        if (res.success && res.data?.subscription) {
          const sub = res.data.subscription;
          const plan = sub.plan;
          const isSub = Boolean(sub.isSubscribed);
          const quotas = sub.quotas;

          const data: DashboardPlanData = {
            planName: plan?.nameAr || (isSub ? "باقة مدفوعة" : "الباقة المجانية"),
            planNameEn: plan?.nameEn || (isSub ? "Paid Plan" : "Free Tier"),
            planSlug: (plan?.slug || (isSub ? "pro" : "free")).toLowerCase(),
            isSubscribed: isSub,
            billingCycle: sub.billingCycle || "MONTHLY",
            badgeAr: plan?.badgeAr || null,
            currentPeriodEnd: sub.currentPeriodEnd || null,
            amountPaid: sub.amountPaid || 0,
            currency: sub.currency || "SAR",
            quotas: {
              linksUsed: quotas?.links?.used ?? 0,
              linksMax: quotas?.links?.max ?? 5,
              customDomain: Boolean(quotas?.customDomain),
              removeBranding: Boolean(quotas?.removeBranding),
              allowAppointments: Boolean(quotas?.allowAppointments),
              storeCommissionRate: typeof quotas?.storeCommissionRate === "number" ? quotas.storeCommissionRate : (isSub ? 5.0 : 10.0),
            },
          };
          setCachedDashboardPlan(data, scopedUserKey);
          setPlanData(data);
        }
      })
      .catch(() => {
        // graceful fallback to default/cached state
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [userId]);

  return { planData, isLoading };
}
