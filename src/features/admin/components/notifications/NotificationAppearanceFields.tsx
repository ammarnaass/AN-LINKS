"use client";

import React from "react";
import { Check } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import {
  NotificationPayload,
  NotificationType,
  NOTIFICATION_TYPE_MAP,
  PRESET_COLOR_PALETTES,
} from "@/features/notifications";

interface NotificationAppearanceFieldsProps {
  formData: NotificationPayload;
  onChange: (data: NotificationPayload) => void;
  onTypeChange: (type: NotificationType) => void;
}

export function NotificationAppearanceFields({
  formData,
  onChange,
  onTypeChange,
}: NotificationAppearanceFieldsProps) {
  const { t } = useTranslation();

  return (
    <>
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
    </>
  );
}
