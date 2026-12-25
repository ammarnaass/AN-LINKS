"use client";

import React from "react";
import { X, Sparkles } from "lucide-react";
import { useTranslation } from "@/shared/i18n";

interface NotificationFormModalHeaderProps {
  titleId: string;
  isEditing: boolean;
  onClose: () => void;
}

export function NotificationFormModalHeader({
  titleId,
  isEditing,
  onClose,
}: NotificationFormModalHeaderProps) {
  const { t } = useTranslation();

  return (
    <div className="px-6 py-4 border-b border-outline-variant/20 flex items-center justify-between">
      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
          <Sparkles className="w-5 h-5" />
        </div>
        <div>
          <h3 id={titleId} className="text-base font-bold text-on-surface">
            {isEditing ? t("admin.notifications.modalEditTitle") : t("admin.notifications.modalCreateTitle")}
          </h3>
          <p className="text-xs text-on-surface-variant">{t("admin.notifications.modalSubtitle")}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label={t("common.close")}
        className="p-1.5 rounded-xl text-on-surface-variant hover:text-on-surface hover:bg-surface-container cursor-pointer"
      >
        <X className="w-5 h-5" />
      </button>
    </div>
  );
}
