import { fetchJson, postJson } from "@/shared/lib/api-client";
import type {
  AdminAnalyticsData,
  AdminPlatformSettings,
  AdminReportItem,
  AdminUserItem,
  AdminUsersPagination,
} from "../types/admin.types";
import type { AdminSessionDTO } from "@/features/auth";

export async function fetchAdminDashboardBundle(usersUrl: string, includeDemo = false) {
  const anQuery = includeDemo ? "?includeSandbox=1&includeDemo=1" : "";
  const [anRes, uRes, sRes, setRes, rRes, lRes] = await Promise.all([
    fetchJson<{ analytics?: AdminAnalyticsData }>(`/api/admin/analytics${anQuery}`),
    fetchJson<{ users?: AdminUserItem[]; pagination?: AdminUsersPagination }>(usersUrl),
    fetchJson<{ sessions?: AdminSessionDTO[] }>("/api/admin/sessions"),
    fetchJson<{ settings?: AdminPlatformSettings }>("/api/admin/settings"),
    fetchJson<{ reports?: AdminReportItem[] }>("/api/admin/reports"),
    fetchJson<{ total?: number }>("/api/admin/links?limit=1"),
  ]);
  return {
    analytics: anRes.ok ? anRes.data?.analytics : undefined,
    usersData: uRes.ok ? uRes.data : undefined,
    sessions: sRes.ok ? sRes.data?.sessions : undefined,
    settings: setRes.ok ? setRes.data?.settings : undefined,
    reports: rRes.ok ? rRes.data?.reports : undefined,
    linksTotal: lRes.ok ? lRes.data?.total : undefined,
  };
}

export function fetchAdminUsersPage(usersUrl: string) {
  return fetchJson<{ users?: AdminUserItem[]; pagination?: AdminUsersPagination }>(usersUrl);
}

export function updateAdminUserRole(userId: string, role: "ADMIN" | "USER") {
  return postJson<{ error?: string }>(`/api/admin/users/${userId}/role`, { role });
}

export function updateAdminUserSuspend(userId: string, isSuspended: boolean) {
  return postJson<{ error?: string }>(`/api/admin/users/${userId}/suspend`, { isSuspended });
}

export function deleteAdminUserAccount(userId: string) {
  return fetchJson<{ error?: string }>(
    `/api/admin/users/${encodeURIComponent(userId)}/delete`,
    { method: "DELETE" }
  );
}

export function updateAdminUserLocation(userId: string, location: string | null) {
  return postJson<{ location?: string | null; error?: string }>(
    `/api/admin/users/${userId}/location`,
    { location }
  );
}

export function patchAdminPlatformSettings(partial: Partial<AdminPlatformSettings>) {
  return postJson<{ settings?: AdminPlatformSettings; error?: string }>(
    "/api/admin/settings",
    partial,
    "PATCH"
  );
}

export function revokeAdminUserSession(sessionId: string) {
  return fetchJson<{ error?: string }>(`/api/admin/sessions/${sessionId}`, { method: "DELETE" });
}

export function updateAdminReportStatus(reportId: string, status: "RESOLVED" | "DISMISSED") {
  return postJson<{ error?: string }>(`/api/admin/reports/${reportId}`, { status }, "PATCH");
}
