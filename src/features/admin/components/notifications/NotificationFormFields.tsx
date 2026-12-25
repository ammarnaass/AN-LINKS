"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import {
  NotificationPayload,
  NotificationType,
  NotificationTarget,
  NOTIFICATION_TARGET_OPTIONS,
} from "@/features/notifications";
import { NotificationAppearanceFields } from "./NotificationAppearanceFields";

interface NotificationFormFieldsProps {
  formData: NotificationPayload;
  onChange: (data: NotificationPayload) => void;
  onTypeChange: (type: NotificationType) => void;
}

export function NotificationFormFields({
  formData,
  onChange,
  onTypeChange,
}: NotificationFormFieldsProps) {
  const { t } = useTranslation();

  return (
    <div className="space-y-4">
      <NotificationAppearanceFields formData={formData} onChange={onChange} onTypeChange={onTypeChange} />

      <div>
        <label className="block text-xs font-bold text-on-surface mb-1">{t("admin.notifications.fieldTitle")}</label>
        <input
          type="text"
          required
          value={formData.title}
          onChange={(e) => onChange({ ...formData, title: e.target.value })}
          placeholder={t("admin.notifications.fieldTitlePlaceholder")}
          className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 text-xs font-medium text-on-surface focus:outline-none focus:border-primary"
        />
      </div>

      <div>
        <label className="block text-xs font-bold text-on-surface mb-1">{t("admin.notifications.fieldMessage")}</label>
        <textarea
          required
          rows={3}
          value={formData.message}
          onChange={(e) => onChange({ ...formData, message: e.target.value })}
          placeholder={t("admin.notifications.fieldMessagePlaceholder")}
          className="w-full px-3.5 py-2 rounded-xl bg-surface-container-low border border-outline-variant/30 text-xs font-medium text-on-surface focus:outline-none focus:border-primary resize-none"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-bold text-on-surface mb-1">{t("admin.notifications.fieldTarget")}</label>
          <select
            value={formData.target}
            onChange={(e) => onChange({ ...formData, target: e.target.value as NotificationTarget })}
            className="w-full px-3 py-2 rounded-xl bg-surface-container-low border border-outline-variant/30 text-xs text-on-surface focus:outline-none focus:border-primary"
          >
            {NOTIFICATION_TARGET_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {t(`admin.notifications.targets.${opt.value}`)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-bold text-on-surface mb-1">{t("admin.notifications.fieldAutoDismiss")}</label>
          <input
            type="number"
            min={0}
            max={60}
            value={formData.autoDismissSeconds ?? 10}
            onChange={(e) => onChange({ ...formData, autoDismissSeconds: Number(e.target.value) })}
            className="w-full px-3 py-2 rounded-xl bg-surface-container-low border border-outline-variant/30 text-xs text-on-surface focus:outline-none focus:border-primary"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-bold text-on-surface mb-1">{t("admin.notifications.fieldActionLabel")}</label>
          <input
            type="text"
            value={formData.actionLabel || ""}
            onChange={(e) => onChange({ ...formData, actionLabel: e.target.value })}
            placeholder={t("admin.notifications.fieldActionPlaceholder")}
            className="w-full px-3 py-2 rounded-xl bg-surface-container-low border border-outline-variant/30 text-xs text-on-surface focus:outline-none focus:border-primary"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-on-surface mb-1">{t("admin.notifications.fieldActionUrl")}</label>
          <input
            type="text"
            value={formData.actionUrl || ""}
            onChange={(e) => onChange({ ...formData, actionUrl: e.target.value })}
            placeholder="/pricing"
            className="w-full px-3 py-2 rounded-xl bg-surface-container-low border border-outline-variant/30 text-xs text-on-surface focus:outline-none focus:border-primary"
            dir="ltr"
          />
        </div>
      </div>
    </div>
  );
}
