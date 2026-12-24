"use client";

import { useState, useEffect, useCallback, useRef } from "react";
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

const REFETCH_COOLDOWN_MS = 15_000;

/** Loads and caches the creator's active subscription tier and quota allowances. */
export function useDashboardPlan() {
  const { user } = useCurrentUser();
  const userId = user?.id || user?.username || null;
  const [planData, setPlanData] = useState<DashboardPlanData>(() => getCachedDashboardPlan(userId));
  const [isLoading, setIsLoading] = useState(() => !hasValidCachedDashboardPlan(userId));
  const lastFetchedRef = useRef<number>(0);

  const refreshPlan = useCallback(async (force = false) => {
    const now = Date.now();
    if (!force && now - lastFetchedRef.current < REFETCH_COOLDOWN_MS) return;
    lastFetchedRef.current = now;
    const scopedUserKey = userId ?? "guest";
    try {
      const { ok, data: res } = await fetchDashboardSubscriptionSnapshot();
      if (ok && res?.success && res.data?.subscription) {
        const data = mapSubscriptionToDashboardPlan(res.data.subscription);
        setCachedDashboardPlan(data, scopedUserKey);
        setPlanData(data);
      }
    } catch {
      // graceful fallback to cached state
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    setPlanData(getCachedDashboardPlan(userId));
  }, [userId]);

  useEffect(() => {
    void refreshPlan(true);

    const onFocusOrVisible = () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      void refreshPlan(false);
    };
    window.addEventListener("focus", onFocusOrVisible);
    document.addEventListener("visibilitychange", onFocusOrVisible);
    return () => {
      window.removeEventListener("focus", onFocusOrVisible);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
    };
  }, [refreshPlan]);

  return { planData, isLoading, refreshPlan };
}
