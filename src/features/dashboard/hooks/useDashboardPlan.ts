"use client";

import { useState, useEffect } from "react";
import { useCurrentUser } from "@/features/auth";
import { fetchDashboardSubscriptionSnapshot } from "../services/dashboard.client";
import {
  clearCachedDashboardPlan,
  getCachedDashboardPlan,
  getPlanStorageKey,
  hasValidCachedDashboardPlan,
  mapSubscriptionToDashboardPlan,
  setCachedDashboardPlan,
  type DashboardPlanData,
  type DashboardPlanQuotas,
} from "./dashboard-plan.helper";

export {
  clearCachedDashboardPlan,
  getCachedDashboardPlan,
  getPlanStorageKey,
  setCachedDashboardPlan,
  type DashboardPlanData,
  type DashboardPlanQuotas,
};

/** Loads and caches the creator's active subscription tier and quota allowances. */
export function useDashboardPlan() {
  const { user } = useCurrentUser();
  const userId = user?.id || user?.username || null;
  const [planData, setPlanData] = useState<DashboardPlanData>(() => getCachedDashboardPlan(userId));
  const [isLoading, setIsLoading] = useState(() => !hasValidCachedDashboardPlan(userId));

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
          const data = mapSubscriptionToDashboardPlan(res.data.subscription);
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
