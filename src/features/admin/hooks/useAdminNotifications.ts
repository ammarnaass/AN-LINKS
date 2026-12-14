"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "@/shared/i18n";
import { SystemNotificationItem, NotificationPayload } from "@/features/notifications";
import {
  deleteAdminNotification,
  fetchAdminNotificationsList,
  patchAdminNotificationActive,
  saveAdminNotification,
} from "../services/admin-content.client";

/** Manages system notifications list, modal state, saving, toggling, and deletion in admin. */
export function useAdminNotifications() {
  const { t } = useTranslation();
  const [notifications, setNotifications] = useState<SystemNotificationItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<SystemNotificationItem | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchNotifications = useCallback(async () => {
    try {
      setIsLoading(true);
      const { ok, data } = await fetchAdminNotificationsList();
      if (ok) {
        setNotifications(data.notifications || []);
      }
    } catch (err) {
      console.error("Failed to fetch admin notifications:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const handleSave = async (payload: NotificationPayload) => {
    const { ok } = await saveAdminNotification(editingItem?.id, payload);
    if (!ok) {
      throw new Error(t(editingItem ? "admin.notifications.updateError" : "admin.notifications.createError"));
    }
    await fetchNotifications();
  };

  const confirmDelete = async () => {
    if (!pendingDeleteId) return;
    setIsDeleting(true);
    try {
      const { ok } = await deleteAdminNotification(pendingDeleteId);
      if (ok) {
        setNotifications((prev) => prev.filter((item) => item.id !== pendingDeleteId));
        setPendingDeleteId(null);
      }
    } catch (err) {
      console.error("Failed to delete notification:", err);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleToggleActive = async (item: SystemNotificationItem) => {
    const nextState = !item.isActive;
    setNotifications((prev) =>
      prev.map((n) => (n.id === item.id ? { ...n, isActive: nextState } : n))
    );
    try {
      await patchAdminNotificationActive(item.id, nextState);
    } catch {
      await fetchNotifications();
    }
  };

  return {
    notifications,
    isLoading,
    isModalOpen,
    setIsModalOpen,
    editingItem,
    setEditingItem,
    pendingDeleteId,
    setPendingDeleteId,
    isDeleting,
    fetchNotifications,
    handleSave,
    confirmDelete,
    handleToggleActive,
  };
}
