import { fetchJson, postJson } from "@/shared/lib/api-client";
import { ActiveNotificationDto } from "../types/notification.types";

export async function fetchActiveNotifications(): Promise<ActiveNotificationDto[]> {
  try {
    const res = await fetch("/api/notifications/active", {
      method: "GET",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.notifications) ? data.notifications : [];
  } catch (err) {
    console.error("Failed to fetch active notifications:", err);
    return [];
  }
}

export async function trackNotificationClick(id: string): Promise<void> {
  if (!id) return;
  try {
    await fetch(`/api/notifications/${id}/click`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
    });
  } catch {
    // Ignore tracking failures gracefully
  }
}

export function fetchWebPushSubscriptionStatus() {
  return fetchJson<{
    success?: boolean;
    vapidPublicKey?: string;
    hasSubscription?: boolean;
    error?: string;
  }>("/api/notifications/push/subscribe");
}

export function saveWebPushSubscription(endpoint: string | undefined, keys: Record<string, string> | undefined) {
  return postJson<{ success?: boolean; error?: string }>(
    "/api/notifications/push/subscribe",
    { endpoint, keys }
  );
}
