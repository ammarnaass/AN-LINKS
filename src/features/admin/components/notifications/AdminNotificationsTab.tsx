"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Bell, Plus, RefreshCw } from "lucide-react";
import { ConfirmActionModal } from "@/shared/ui";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { SystemNotificationItem, NotificationPayload } from "@/features/notifications";
import { NotificationStatsCards } from "./NotificationStatsCards";
import { NotificationFormModal } from "./NotificationFormModal";
import { NotificationTable } from "./NotificationTable";
import {
  deleteAdminNotification,
  fetchAdminNotificationsList,
  patchAdminNotificationActive,
  saveAdminNotification,
} from "../../services/admin-content.client";

export function AdminNotificationsTab() {
  const { t, locale, direction } = useTranslation();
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

  return (
    <div className={`space-y-6 ${getFontClass(locale)}`} dir={direction}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-3xl bg-surface-container-low border border-outline-variant/30">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Bell className="w-5 h-5 text-primary" />
            <h2 className="text-lg font-black text-on-surface">{t("admin.notifications.title")}</h2>
          </div>
          <p className="text-xs text-on-surface-variant">{t("admin.notifications.subtitle")}</p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={fetchNotifications}
            disabled={isLoading}
            className="p-2.5 rounded-xl border border-outline-variant/30 text-on-surface-variant hover:text-on-surface hover:bg-surface-container cursor-pointer transition-colors"
            title={t("admin.shell.refreshData")}
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setIsModalOpen(true);
            }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-on-primary text-xs font-bold shadow-md hover:brightness-110 active:scale-95 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t("admin.notifications.createBtn")}</span>
          </button>
        </div>
      </div>

      <NotificationStatsCards notifications={notifications} />

      <NotificationTable
        notifications={notifications}
        isLoading={isLoading}
        onEdit={(item) => {
          setEditingItem(item);
          setIsModalOpen(true);
        }}
        onDelete={(id) => setPendingDeleteId(id)}
        onToggleActive={handleToggleActive}
      />

      {isModalOpen && (
        <NotificationFormModal
          initialData={editingItem}
          onSave={handleSave}
          onClose={() => {
            setIsModalOpen(false);
            setEditingItem(null);
          }}
        />
      )}

      <ConfirmActionModal
        isOpen={Boolean(pendingDeleteId)}
        title={t("admin.notifications.deleteConfirmTitle")}
        confirmLabel={t("common.delete")}
        isLoading={isDeleting}
        onClose={() => setPendingDeleteId(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
