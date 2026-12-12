import { fetchJson } from "@/shared/lib/api-client";

export async function fetchAnalyticsDashboard(range: string) {
  return fetchJson<{ success?: boolean; analytics?: unknown }>(
    `/api/analytics?range=${encodeURIComponent(range)}`
  );
}
