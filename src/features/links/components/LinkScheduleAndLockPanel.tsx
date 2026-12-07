"use client";

import React from "react";
import { Calendar, Lock, ShieldAlert } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { LinkData } from "../types/links.types";

interface LinkScheduleAndLockPanelProps {
  link: LinkData;
  onUpdate: (updated: LinkData) => void;
}

function toDatetimeLocal(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const offsetMs = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offsetMs).toISOString().slice(0, 16);
}

/**
 * Modular panel inside LinkCardItem allowing creators to configure
 * scheduled start/end dates, PIN protection, and +18 sensitive content warnings.
 */
export function LinkScheduleAndLockPanel({
  link,
  onUpdate,
}: LinkScheduleAndLockPanelProps) {
  const { t } = useTranslation();
  const [pinDraft, setPinDraft] = React.useState(link.pinCode || "");
  const [startDraft, setStartDraft] = React.useState(toDatetimeLocal(link.scheduledStart));
  const [endDraft, setEndDraft] = React.useState(toDatetimeLocal(link.scheduledEnd));
  const [scheduleError, setScheduleError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setPinDraft(link.pinCode || "");
  }, [link.pinCode]);

  React.useEffect(() => {
    setStartDraft(toDatetimeLocal(link.scheduledStart));
  }, [link.scheduledStart]);

  React.useEffect(() => {
    setEndDraft(toDatetimeLocal(link.scheduledEnd));
  }, [link.scheduledEnd]);

  const commitSchedule = (field: "scheduledStart" | "scheduledEnd", rawValue: string) => {
    setScheduleError(null);
    const trimmed = rawValue.trim();
    if (!trimmed) {
      if (link[field]) onUpdate({ ...link, [field]: null });
      return;
    }
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) {
      setScheduleError(t("links.scheduleInvalidDate"));
      return;
    }
    const iso = parsed.toISOString();
    const nextStart = field === "scheduledStart" ? iso : link.scheduledStart;
    const nextEnd = field === "scheduledEnd" ? iso : link.scheduledEnd;
    if (nextStart && nextEnd && new Date(nextStart).getTime() > new Date(nextEnd).getTime()) {
      setScheduleError(t("links.scheduleEndBeforeStart"));
      return;
    }
    if (iso !== (link[field] || null)) {
      onUpdate({ ...link, [field]: iso });
    }
  };

  return (
    <div className="mt-3 pt-3 border-t border-outline-variant/25 space-y-3 text-xs">
      {scheduleError && (
        <p className="text-[11px] text-error font-semibold">{scheduleError}</p>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label htmlFor={`link-sched-start-${link.id}`} className="font-semibold text-on-surface flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-primary" />
            <span>{t("links.scheduleStart")}</span>
          </label>
          <input
            id={`link-sched-start-${link.id}`}
            type="datetime-local"
            value={startDraft}
            onChange={(e) => {
              setStartDraft(e.target.value);
              setScheduleError(null);
            }}
            onBlur={() => commitSchedule("scheduledStart", startDraft)}
            dir="ltr"
            className="w-full px-2.5 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-on-surface"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor={`link-sched-end-${link.id}`} className="font-semibold text-on-surface flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span>{t("links.scheduleEnd")}</span>
          </label>
          <input
            id={`link-sched-end-${link.id}`}
            type="datetime-local"
            value={endDraft}
            onChange={(e) => {
              setEndDraft(e.target.value);
              setScheduleError(null);
            }}
            onBlur={() => commitSchedule("scheduledEnd", endDraft)}
            dir="ltr"
            className="w-full px-2.5 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-on-surface"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center pt-1">
        <div className="space-y-1">
          <label htmlFor={`link-pin-${link.id}`} className="font-semibold text-on-surface flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-primary" />
            <span>{t("links.pinLock")}</span>
          </label>
          <input
            id={`link-pin-${link.id}`}
            type="text"
            maxLength={8}
            placeholder={t("links.pinPlaceholder")}
            value={pinDraft}
            onChange={(e) => setPinDraft(e.target.value)}
            onBlur={() => {
              const trimmed = pinDraft.trim() || null;
              if (trimmed !== (link.pinCode || null)) {
                onUpdate({ ...link, pinCode: trimmed });
              }
            }}
            dir="ltr"
            className="w-full px-2.5 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-on-surface font-mono"
          />
        </div>

        <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-surface-container-lowest/60 border border-outline-variant/30 cursor-pointer mt-4 sm:mt-5">
          <span className="font-semibold text-on-surface flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
            <span>{t("links.sensitiveWarning")}</span>
          </span>
          <input
            type="checkbox"
            checked={Boolean(link.isSensitive)}
            onChange={(e) => onUpdate({ ...link, isSensitive: e.target.checked })}
            className="w-4 h-4 accent-primary rounded"
          />
        </label>
      </div>
    </div>
  );
}
