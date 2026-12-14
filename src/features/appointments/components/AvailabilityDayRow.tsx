"use client";

import React from "react";
import { Clock } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import type { AvailabilityRuleInput } from "../types/appointments.types";

interface AvailabilityDayRowProps {
  rule: AvailabilityRuleInput;
  onUpdate: (dayIndex: number, field: keyof AvailabilityRuleInput, value: unknown) => void;
}

export function AvailabilityDayRow({ rule, onUpdate }: AvailabilityDayRowProps) {
  const { t } = useTranslation();
  const dayName = t(`appointments.days.${rule.dayOfWeek}`);

  return (
    <div
      className={`p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
        rule.isActive ? "" : "bg-surface-container-low/40 opacity-70"
      }`}
    >
      <div className="flex items-center gap-3">
        <input
          type="checkbox"
          id={`day-${rule.dayOfWeek}`}
          checked={rule.isActive}
          onChange={(e) => onUpdate(rule.dayOfWeek, "isActive", e.target.checked)}
          className="w-4 h-4 rounded text-primary border-outline-variant"
        />
        <label
          htmlFor={`day-${rule.dayOfWeek}`}
          className="text-xs sm:text-sm font-bold text-on-surface cursor-pointer"
        >
          {dayName}
        </label>
      </div>

      {rule.isActive ? (
        <div className="flex items-center gap-2 text-xs flex-wrap">
          <span className="text-on-surface-variant flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-primary" /> {t("appointments.fromLabel")}
          </span>
          <input
            type="time"
            aria-label={`${dayName} ${t("appointments.fromLabel")}`}
            value={rule.startTime}
            onChange={(e) => onUpdate(rule.dayOfWeek, "startTime", e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-surface-container-high border border-outline-variant/30 text-on-surface font-mono"
          />
          <span className="text-on-surface-variant">{t("appointments.toLabel")}</span>
          <input
            type="time"
            aria-label={`${dayName} ${t("appointments.toLabel")}`}
            value={rule.endTime}
            onChange={(e) => onUpdate(rule.dayOfWeek, "endTime", e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-surface-container-high border border-outline-variant/30 text-on-surface font-mono"
          />
          <span className="text-on-surface-variant me-1">{t("appointments.slotLabel")}</span>
          <select
            aria-label={`${dayName} ${t("appointments.slotLabel")}`}
            value={rule.slotMinutes}
            onChange={(e) => onUpdate(rule.dayOfWeek, "slotMinutes", Number(e.target.value))}
            className="px-2 py-1.5 rounded-lg bg-surface-container-high border border-outline-variant/30 text-on-surface"
          >
            {[15, 30, 45, 60].map((m) => (
              <option key={m} value={m}>{m} {t("appointments.minuteShort")}</option>
            ))}
          </select>
        </div>
      ) : (
        <span className="text-xs text-on-surface-variant/70 italic">{t("appointments.dayOffLabel")}</span>
      )}
    </div>
  );
}
