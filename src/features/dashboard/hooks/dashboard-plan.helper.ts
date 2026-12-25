import {
  DEFAULT_PLAN,
  mapSubscriptionToDashboardPlan,
  type DashboardPlanData,
  type DashboardPlanQuotas,
} from "./dashboard-plan.mapper";

export {
  DEFAULT_PLAN,
  mapSubscriptionToDashboardPlan,
  type DashboardPlanData,
  type DashboardPlanQuotas,
};

export function getPlanStorageKey(userId?: string | null): string {
  const cleanId = typeof userId === "string" && userId.trim() ? userId.trim() : "guest";
  return `an_dashboard_plan_cache_${cleanId}`;
}

let memoryPlanUserId: string | null = null;
let memoryPlan: DashboardPlanData | null = null;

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
