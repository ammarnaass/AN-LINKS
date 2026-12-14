"use client";

import React from "react";
import { Bell, Plus, RefreshCw } from "lucide-react";
import { ConfirmActionModal } from "@/shared/ui";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { useAdminNotifications } from "../../hooks/useAdminNotifications";
import { NotificationStatsCards } from "./NotificationStatsCards";
import { NotificationFormModal } from "./NotificationFormModal";
import { NotificationTable } from "./NotificationTable";

export function AdminNotificationsTab() {
  const { t, locale, direction } = useTranslation();
  const {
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
  } = useAdminNotifications();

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
