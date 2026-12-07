"use client";

import React, { useState, useEffect } from "react";
import { Check, Clock, Save, Globe } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import {
  AvailabilityRuleInput,
  AvailabilityExceptionItem,
} from "../types/appointments.types";
import { SUPPORTED_TIMEZONES } from "../utils/timezone";
import { AvailabilityExceptionsCard } from "./AvailabilityExceptionsCard";

interface AvailabilityRulesTabProps {
  initialRules: AvailabilityRuleInput[];
  initialTimezone: string;
  exceptions: AvailabilityExceptionItem[];
  onSave: (rules: AvailabilityRuleInput[], timezone: string) => Promise<boolean | void>;
  onRefresh: () => Promise<void>;
}

const DAY_KEYS = [0, 1, 2, 3, 4, 5, 6];

function normalizeRules(input: AvailabilityRuleInput[]): AvailabilityRuleInput[] {
  return Array.from({ length: 7 }, (_, i) => {
    const existing = input.find((r) => r.dayOfWeek === i);
    return (
      existing || {
        dayOfWeek: i,
        startTime: "09:00",
        endTime: "17:00",
        slotMinutes: 30,
        isActive: i < 5,
      }
    );
  });
}

export function AvailabilityRulesTab({
  initialRules,
  initialTimezone,
  exceptions,
  onSave,
  onRefresh,
}: AvailabilityRulesTabProps) {
  const { t, locale } = useTranslation();
  const [rules, setRules] = useState<AvailabilityRuleInput[]>(() => normalizeRules(initialRules));
  const [timezone, setTimezone] = useState(initialTimezone || "Asia/Riyadh");
  const [isSaving, setIsSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    setRules(normalizeRules(initialRules));
  }, [initialRules]);

  useEffect(() => {
    if (initialTimezone) setTimezone(initialTimezone);
  }, [initialTimezone]);

  const updateRule = (dayIndex: number, field: keyof AvailabilityRuleInput, value: unknown) => {
    setRules((prev) =>
      prev.map((r) => (r.dayOfWeek === dayIndex ? { ...r, [field]: value } : r))
    );
    setSavedSuccess(false);
  };

  const handleSave = async () => {
    try {
      setIsSaving(true);
      const ok = await onSave(rules, timezone);
      if (ok !== false) {
        setSavedSuccess(true);
        setTimeout(() => setSavedSuccess(false), 3000);
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-bold text-on-surface">{t("appointments.availTitle")}</h4>
          <p className="text-xs text-on-surface-variant">{t("appointments.availSubtitle")}</p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-container-high border border-outline-variant/30 text-xs">
            <Globe className="w-3.5 h-3.5 text-primary" />
            <select
              aria-label={t("appointments.availTitle")}
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="bg-transparent text-on-surface font-medium focus:outline-none"
            >
              {SUPPORTED_TIMEZONES.map((tz) => (
                <option key={tz.value} value={tz.value} className="bg-surface-container">
                  {locale === "fr" ? tz.labelFr : locale === "en" ? tz.labelEn : tz.labelAr}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={handleSave}
            disabled={isSaving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-primary text-on-primary hover:bg-primary/90 transition-all shadow-sm cursor-pointer"
          >
            {savedSuccess ? (
              <>
                <Check className="w-4 h-4" /> {t("appointments.savedBtn")}
              </>
            ) : (
              <>
                <Save className="w-4 h-4" /> {isSaving ? t("common.saving") : t("appointments.saveScheduleBtn")}
              </>
            )}
          </button>
        </div>
      </div>

      <div className="bg-surface-container/40 rounded-2xl border border-outline-variant/25 divide-y divide-outline-variant/15 overflow-hidden">
        {rules.map((rule) => (
          <div
            key={rule.dayOfWeek}
            className={`p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              rule.isActive ? "" : "bg-surface-container-low/40 opacity-70"
            }`}
          >
            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                id={`day-${rule.dayOfWeek}`}
                checked={rule.isActive}
                onChange={(e) => updateRule(rule.dayOfWeek, "isActive", e.target.checked)}
                className="w-4 h-4 rounded text-primary border-outline-variant"
              />
              <label
                htmlFor={`day-${rule.dayOfWeek}`}
                className="text-xs sm:text-sm font-bold text-on-surface cursor-pointer"
              >
                {t(`appointments.days.${DAY_KEYS[rule.dayOfWeek]}`)}
              </label>
            </div>

            {rule.isActive ? (
              <div className="flex items-center gap-2 text-xs flex-wrap">
                <span className="text-on-surface-variant flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-primary" /> {t("appointments.fromLabel")}
                </span>
                <input
                  type="time"
                  aria-label={`${t(`appointments.days.${DAY_KEYS[rule.dayOfWeek]}`)} ${t("appointments.fromLabel")}`}
                  value={rule.startTime}
                  onChange={(e) => updateRule(rule.dayOfWeek, "startTime", e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg bg-surface-container-high border border-outline-variant/30 text-on-surface font-mono"
                />
                <span className="text-on-surface-variant">{t("appointments.toLabel")}</span>
                <input
                  type="time"
                  aria-label={`${t(`appointments.days.${DAY_KEYS[rule.dayOfWeek]}`)} ${t("appointments.toLabel")}`}
                  value={rule.endTime}
                  onChange={(e) => updateRule(rule.dayOfWeek, "endTime", e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg bg-surface-container-high border border-outline-variant/30 text-on-surface font-mono"
                />
                <span className="text-on-surface-variant me-1">{t("appointments.slotLabel")}</span>
                <select
                  aria-label={`${t(`appointments.days.${DAY_KEYS[rule.dayOfWeek]}`)} ${t("appointments.slotLabel")}`}
                  value={rule.slotMinutes}
                  onChange={(e) => updateRule(rule.dayOfWeek, "slotMinutes", Number(e.target.value))}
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
        ))}
      </div>

      <AvailabilityExceptionsCard exceptions={exceptions} onRefresh={onRefresh} />
    </div>
  );
}
