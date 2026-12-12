import { fetchJson, postJson } from "@/shared/lib/api-client";
import type { AdminLinkItem, AdminPlatformAnalyticsResponse } from "../types/admin.types";
import type { PlatformDTO } from "@/features/links";
import type { NotificationPayload, SystemNotificationItem } from "@/features/notifications";

export function fetchAdminModerationLinks(params: {
  search?: string;
  platformId?: string;
  status?: string;
  page: number;
  limit?: number;
}) {
  const p = new URLSearchParams();
  if (params.search?.trim()) p.set("search", params.search.trim());
  if (params.platformId && params.platformId !== "all") p.set("platformId", params.platformId);
  if (params.status && params.status !== "all") p.set("status", params.status);
  p.set("page", String(params.page));
  p.set("limit", String(params.limit ?? 15));
  return fetchJson<{
    success?: boolean;
    items?: AdminLinkItem[];
    total?: number;
    totalPages?: number;
    error?: string;
  }>(`/api/admin/links?${p.toString()}`);
}

export function patchAdminModerationLink(id: string, patch: Record<string, unknown>) {
  return postJson<{ success?: boolean; error?: string }>(
    `/api/admin/links/${encodeURIComponent(id)}`,
    patch,
    "PATCH"
  );
}

export function fetchAdminLinkAnalytics() {
  return fetchJson<{
    success?: boolean;
    data?: AdminPlatformAnalyticsResponse;
    error?: string;
  } & Partial<AdminPlatformAnalyticsResponse>>("/api/admin/links/analytics");
}

export function fetchAdminPlatformsCatalog() {
  return fetchJson<{ success?: boolean; platforms?: PlatformDTO[]; error?: string }>(
    "/api/admin/platforms"
  );
}

export function saveAdminPlatform(id: string | undefined, payload: Record<string, unknown>) {
  const url = id ? `/api/admin/platforms/${encodeURIComponent(id)}` : "/api/admin/platforms";
  return postJson<{ success?: boolean; platform?: PlatformDTO; error?: string }>(
    url,
    payload,
    id ? "PATCH" : "POST"
  );
}

export function toggleAdminPlatformEnabled(id: string, isEnabled: boolean) {
  return postJson<{ success?: boolean; error?: string }>(
    `/api/admin/platforms/${encodeURIComponent(id)}`,
    { isEnabled },
    "PATCH"
  );
}

export function deleteAdminPlatform(id: string) {
  return fetchJson<{ success?: boolean; error?: string }>(
    `/api/admin/platforms/${encodeURIComponent(id)}`,
    { method: "DELETE" }
  );
}

export function fetchAdminNewsletterData(page: number) {
  return fetchJson<{
    success?: boolean;
    stats?: unknown;
    subscribers?: unknown[];
    broadcasts?: unknown[];
    pagination?: { hasMore?: boolean };
    error?: string;
  }>(`/api/admin/newsletter?page=${page}&limit=50`);
}

export function postAdminNewsletterAction(payload: Record<string, unknown>) {
  return postJson<{ success?: boolean; message?: string; error?: string }>(
    "/api/admin/newsletter",
    payload
  );
}

export function fetchAdminNotificationsList() {
  return fetchJson<{
    success?: boolean;
    notifications?: SystemNotificationItem[];
    error?: string;
  }>("/api/admin/notifications");
}

export function saveAdminNotification(id: string | undefined, payload: NotificationPayload) {
  const url = id ? `/api/admin/notifications/${encodeURIComponent(id)}` : "/api/admin/notifications";
  return postJson<{ success?: boolean; error?: string }>(url, payload, id ? "PUT" : "POST");
}

export function patchAdminNotificationActive(id: string, isActive: boolean) {
  return postJson<{ success?: boolean; error?: string }>(
    `/api/admin/notifications/${encodeURIComponent(id)}`,
    { isActive },
    "PUT"
  );
}

export function deleteAdminNotification(id: string) {
  return fetchJson<{ success?: boolean; error?: string }>(
    `/api/admin/notifications/${encodeURIComponent(id)}`,
    { method: "DELETE" }
  );
}
