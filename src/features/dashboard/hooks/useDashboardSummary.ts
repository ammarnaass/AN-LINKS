"use client";

import { useEffect, useState } from "react";
import type { DashboardSummaryData } from "../types/dashboard.types";
import { fetchDashboardSummary } from "../services/dashboard.client";

/** Fetches dashboard 30-day summary metrics and reports active services count. */
export function useDashboardSummary(
  onServicesCount?: (count: number) => void,
  refreshTrigger = 0
) {
  const [summary, setSummary] = useState<DashboardSummaryData | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setLoadFailed(false);
    fetchDashboardSummary()
      .then(({ ok, data }) => {
        if (!active) return;
        if (!ok || !data.success || !data.summary) {
          setLoadFailed(true);
          return;
        }
        setSummary(data.summary);
        onServicesCount?.(data.summary.activeServicesCount ?? 0);
      })
      .catch(() => {
        if (active) setLoadFailed(true);
      });
    return () => {
      active = false;
    };
  }, [onServicesCount, refreshTrigger]);

  return { summary, loadFailed };
}
