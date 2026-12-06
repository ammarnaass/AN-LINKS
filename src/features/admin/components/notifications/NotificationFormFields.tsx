"use client";

import React from "react";
import { Check } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import {
  NotificationPayload,
  NotificationType,
  NotificationTarget,
  NOTIFICATION_TYPE_MAP,
  NOTIFICATION_TARGET_OPTIONS,
  PRESET_COLOR_PALETTES,
} from "@/features/notifications";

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
      <div>
        <label className="block text-xs font-bold text-on-surface mb-1">{t("admin.notifications.fieldType")}</label>
        <div className="grid grid-cols-3 gap-2">
          {(Object.keys(NOTIFICATION_TYPE_MAP) as NotificationType[]).map((typeKey) => {
            const meta = NOTIFICATION_TYPE_MAP[typeKey];
            const isSelected = formData.type === typeKey;
            const label = t(`admin.notifications.types.${typeKey}`);
            return (
              <button
                key={typeKey}
                type="button"
                onClick={() => onTypeChange(typeKey)}
                className={`p-2.5 rounded-xl border text-xs font-bold flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                  isSelected
                    ? "bg-surface-container border-primary shadow-sm"
                    : "border-outline-variant/20 hover:border-outline-variant/40 bg-surface-container-low"
                }`}
              >
                <span className="w-3 h-3 rounded-full" style={{ backgroundColor: meta.defaultColor }} />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label className="block text-xs font-bold text-on-surface mb-1">{t("admin.notifications.fieldColor")}</label>
        <div className="flex flex-wrap items-center gap-2 mb-2">
          {PRESET_COLOR_PALETTES.map((p) => (
            <button
              key={p.color}
              type="button"
              onClick={() => onChange({ ...formData, color: p.color })}
              title={p.label}
              className="w-7 h-7 rounded-full border-2 transition-transform hover:scale-110 flex items-center justify-center cursor-pointer"
              style={{
                backgroundColor: p.color,
                borderColor: formData.color === p.color ? "#ffffff" : "transparent",
              }}
            >
              {formData.color === p.color && <Check className="w-3.5 h-3.5 text-white" />}
            </button>
          ))}
          <input
            type="color"
            value={formData.color || "#6366f1"}
            onChange={(e) => onChange({ ...formData, color: e.target.value })}
            className="w-7 h-7 rounded-full cursor-pointer bg-transparent border-0"
            title={t("admin.notifications.fieldCustomColorTitle")}
          />
          <span className="text-xs font-mono text-outline pe-1" dir="ltr">{formData.color}</span>
        </div>
      </div>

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
