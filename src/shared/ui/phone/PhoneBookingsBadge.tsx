"use client";

import React from "react";
import { CalendarCheck } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import type { BioModuleCardStyle } from "@/shared/types/appearance-config.types";

interface PhoneBookingsBadgeProps {
  servicesCount?: number;
  bookingStyle?: BioModuleCardStyle;
  accentColor?: string | null;
  onFocus?: () => void;
}

export function PhoneBookingsBadge({
  servicesCount = 0,
  bookingStyle = "full",
  accentColor,
  onFocus,
}: PhoneBookingsBadgeProps) {
  const { t } = useTranslation();
  const isSample = !servicesCount || servicesCount <= 0;
  const displayCount = isSample ? 1 : servicesCount;
  const accent = accentColor || "#4edea3";

  return (
    <div
      onClick={onFocus}
      className={`w-full my-2 px-3 rounded-xl bg-primary/15 border border-primary/30 flex items-center justify-between gap-2 text-start cursor-pointer ${
        bookingStyle === "compact" ? "py-2" : "py-2.5"
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <CalendarCheck className="w-4 h-4 shrink-0" style={{ color: accent }} />
        <div className="min-w-0">
          <span className="text-[11px] font-bold text-on-surface block truncate">
            {t("appearance.phoneBookingsAvailable", { count: displayCount })}
          </span>
          {isSample && bookingStyle === "full" && (
            <span className="text-[9px] text-primary font-semibold">{t("appearance.samplePreviewBadge")}</span>
          )}
        </div>
      </div>
      <span
        className="text-[10px] px-2 py-0.5 rounded-full text-slate-950 font-bold shrink-0"
        style={{ backgroundColor: accent }}
      >
        {t("appearance.phoneBookNow")}
      </span>
    </div>
  );
}
