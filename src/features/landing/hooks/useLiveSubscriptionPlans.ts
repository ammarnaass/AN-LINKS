"use client";

import { useEffect, useState } from "react";
import { fetchPublicSubscriptionPlans } from "../services/landing.client";
import type { LivePlanWithMeta } from "../types/pricing-page.types";

/** Loads public subscription plans from the API, falling back silently on failure. */
export function useLiveSubscriptionPlans() {
  const [livePlans, setLivePlans] = useState<LivePlanWithMeta[]>([]);

  useEffect(() => {
    if (typeof fetch !== "function") return;
    let active = true;
    fetchPublicSubscriptionPlans()
      .then(({ ok, data: json }) => {
        if (!active || !ok || !json?.success) return;
        if (Array.isArray(json.plans)) setLivePlans(json.plans as LivePlanWithMeta[]);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return livePlans;
}
