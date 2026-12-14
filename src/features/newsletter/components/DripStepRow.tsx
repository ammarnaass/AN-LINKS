"use client";

import React from "react";
import { Trash2 } from "lucide-react";
import type { DripStepItem } from "../hooks/useEmailDripSteps";

interface DripStepRowProps {
  step: DripStepItem;
  onRequestDelete: (id: string) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
}

export function DripStepRow({ step, onRequestDelete, t }: DripStepRowProps) {
  return (
    <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-surface-container-lowest/70 border border-outline-variant/20 text-xs">
      <div className="space-y-0.5 min-w-0">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded-lg bg-primary/15 text-primary font-bold">
            {t("newsletter.dripDayBadge", { days: step.delayDays })}
          </span>
          <span className="font-bold text-on-surface truncate">{step.subject}</span>
        </div>
        <p className="text-[11px] text-on-surface-variant line-clamp-1">{step.body}</p>
      </div>
      <button
        type="button"
        onClick={() => onRequestDelete(step.id)}
        aria-label={t("newsletter.dripDeleteAria")}
        className="p-1.5 rounded-lg text-on-surface-variant hover:text-error cursor-pointer"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
