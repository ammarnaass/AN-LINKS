"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";

interface NotificationFormModalFooterProps {
  isActive?: boolean;
  isSubmitting: boolean;
  isEditing: boolean;
  onToggleActive: (checked: boolean) => void;
  onClose: () => void;
}

export function NotificationFormModalFooter({
  isActive,
  isSubmitting,
  isEditing,
  onToggleActive,
  onClose,
}: NotificationFormModalFooterProps) {
  const { t } = useTranslation();

  return (
    <div className="pt-4 border-t border-outline-variant/20 flex items-center justify-between">
      <label className="flex items-center gap-2 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={isActive}
          onChange={(e) => onToggleActive(e.target.checked)}
          className="w-4 h-4 rounded text-primary focus:ring-primary"
        />
        <span className="text-xs font-bold text-on-surface">{t("admin.notifications.activateNowLabel")}</span>
      </label>

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-xl border border-outline-variant/30 text-xs font-bold text-on-surface hover:bg-surface-container transition-colors cursor-pointer"
        >
          {t("common.cancel")}
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="px-5 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold shadow-md hover:brightness-110 active:scale-95 transition-all disabled:opacity-50 cursor-pointer"
        >
          {isSubmitting
            ? t("common.saving")
            : isEditing
              ? t("admin.notifications.saveEditBtn")
              : t("admin.notifications.publishNowBtn")}
        </button>
      </div>
    </div>
  );
}
