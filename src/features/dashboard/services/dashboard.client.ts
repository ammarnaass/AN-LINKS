import { fetchJson } from "@/shared/lib/api-client";
import type { DashboardSummaryData } from "../types/dashboard.types";

export function fetchDashboardSummary() {
  return fetchJson<{ success?: boolean; summary?: DashboardSummaryData }>(
    "/api/dashboard/summary"
  );
}
