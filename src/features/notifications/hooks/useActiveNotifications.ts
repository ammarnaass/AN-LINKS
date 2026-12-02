"use client";

import { useState, useEffect, useCallback } from "react";
import { ActiveNotificationDto } from "../types/notification.types";
import { fetchActiveNotifications, trackNotificationClick } from "../services/notifications.client";
import {
  isNotificationDismissed,
  markNotificationDismissed,
} from "../services/notification-storage.utils";

export function useActiveNotifications() {
  const [notifications, setNotifications] = useState<ActiveNotificationDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    try {
      const items = await fetchActiveNotifications();
      const visible = items.filter((item) => !isNotificationDismissed(item.id));
      setNotifications(visible);
    } catch (err) {
      console.error("Error loading notifications:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const dismiss = useCallback((id: string) => {
    markNotificationDismissed(id);
    setNotifications((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleClickAction = useCallback(
    (id: string, url?: string | null) => {
      trackNotificationClick(id);
      if (url && typeof window !== "undefined") {
        const trimmed = url.trim();
        if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
          window.open(trimmed, "_blank", "noopener,noreferrer");
        } else if (trimmed.startsWith("/") && !trimmed.startsWith("//") && !/[\u0000-\u001f\u007f\\]/.test(trimmed)) {
          window.location.href = trimmed;
        }
      }
      dismiss(id);
    },
    [dismiss]
  );

  return {
    notifications,
    isLoading,
    dismiss,
    handleClickAction,
    reload: loadNotifications,
  };
}
