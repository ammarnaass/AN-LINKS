"use client";

import React from "react";
import { ArrowRight, Calendar, Clock, Loader2, Globe, CalendarOff } from "lucide-react";
import { toIntlLocale, useTranslation } from "@/shared/i18n";
import type {
  ConsultationServiceItem,
  ConsultationSlot,
  PublicGatewayOption,
} from "../types/appointments.types";
import { useBookingDateSlots } from "../hooks/useBookingDateSlots";

export interface SlotsLoadedMeta {
  creatorTimezone: string;
  gateways: PublicGatewayOption[];
}

interface BookingDateSlotStepProps {
  username: string;
  service: ConsultationServiceItem;
  creatorTimezone?: string;
  onBack?: () => void;
  onSelectSlot: (slot: ConsultationSlot, meta: SlotsLoadedMeta) => void;
  accentColor: string;
  isPreview?: boolean;
  hideHeader?: boolean;
}

export function BookingDateSlotStep({
  username,
  service,
  creatorTimezone: initialTimezone = "Asia/Riyadh",
  onBack,
  onSelectSlot,
  accentColor,
  isPreview = false,
  hideHeader = false,
}: BookingDateSlotStepProps) {
  const { locale, t } = useTranslation();
  const intlLocale = toIntlLocale(locale);
  const {
    timezone, dates, selectedDate, setSelectedDate, slots, loading,
    loadError, availableDaysMask, blockedDates, blockReason, gateways,
  } = useBookingDateSlots({ username, service, initialTimezone, isPreview, t });

  return (
    <div className="space-y-4">
      {!hideHeader && onBack && (
        <div className="flex items-center justify-between pb-2 border-b border-outline-variant/25">
          <button
            type="button"
            onClick={onBack}
            className="text-xs text-on-surface-variant hover:text-on-surface inline-flex items-center gap-1 font-semibold transition-colors cursor-pointer"
          >
            <ArrowRight className="w-3.5 h-3.5 rtl:rotate-0 ltr:rotate-180" /> {t("bio.bookingChangeService")}
          </button>
          <span className="text-[11px] font-bold text-on-surface">
            {service.title} ({service.durationMinutes} {t("bio.bookingMinuteShort")})
          </span>
        </div>
      )}

      <div>
        <label className="text-[11px] font-semibold text-on-surface-variant mb-1.5 flex items-center gap-1">
          <Calendar className="w-3.5 h-3.5" style={{ color: accentColor }} /> {t("bio.bookingSelectDate")}
        </label>
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
          {dates.map((dStr) => {
            const safeMidday = new Date(`${dStr}T12:00:00.000Z`);
            const dayOfWeek = safeMidday.getUTCDay();
            const isSelected = selectedDate === dStr;
            const isHoliday = blockedDates.includes(dStr);
            const isDayClosed = availableDaysMask !== null && !availableDaysMask.includes(dayOfWeek);
            const dayName = safeMidday.toLocaleDateString(intlLocale, { timeZone: "UTC", weekday: "short" });
            const dayNum = safeMidday.toLocaleDateString(intlLocale, { timeZone: "UTC", day: "numeric" });

            return (
              <button
                key={dStr}
                type="button"
                onClick={() => setSelectedDate(dStr)}
                className={`flex flex-col items-center justify-center min-w-[56px] py-2 px-1.5 rounded-xl border text-xs transition-all shrink-0 cursor-pointer ${isSelected
                  ? "bg-primary text-on-primary font-bold border-primary shadow-sm"
                  : isHoliday || isDayClosed
                    ? "bg-surface-container-low/40 border-outline-variant/20 text-on-surface-variant/45 opacity-70"
                    : "bg-surface-container-low/75 border-outline-variant/30 text-on-surface hover:bg-surface-container-high"
                  }`}
              >
                <span className="text-[10px] opacity-85">{dayName}</span>
                <span className="text-sm font-black">{dayNum}</span>
                {isHoliday && <span className="text-[9px] text-error font-bold">{t("bio.bookingHoliday")}</span>}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-1.5 gap-2">
          <label className="text-[11px] font-semibold text-on-surface-variant flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-amber-500" /> {t("bio.bookingAvailableSlots")}
          </label>
          <span className="text-[10px] text-on-surface-variant flex items-center gap-1">
            <Globe className="w-3 h-3" /> {t("bio.bookingTimezonePrefix")}{" "}
            {timezone === "Asia/Riyadh" ? t("bio.bookingRiyadhTz") : timezone}
          </span>
        </div>

        {loading ? (
          <div className="py-6 flex justify-center items-center">
            <Loader2 className="w-5 h-5 text-primary animate-spin" />
          </div>
        ) : loadError ? (
          <div role="alert" className="text-center py-4 px-3 text-xs text-error bg-error/10 rounded-xl border border-error/25">
            {loadError}
          </div>
        ) : blockReason ? (
          <div className="text-center py-4 px-3 text-xs text-error bg-error/10 rounded-xl border border-error/25 flex items-center justify-center gap-2">
            <CalendarOff className="w-4 h-4 shrink-0" />
            <span>{t("bio.bookingBlockedDay", { reason: blockReason })}</span>
          </div>
        ) : slots.length === 0 ? (
          <p className="text-center py-4 px-3 text-xs text-on-surface-variant bg-surface-container-low/60 rounded-xl border border-outline-variant/20">
            {t("bio.bookingNoSlots")}
          </p>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-48 overflow-y-auto pe-0.5">
            {slots.map((s, idx) => (
              <button
                key={idx}
                type="button"
                disabled={!s.isAvailable}
                onClick={() => onSelectSlot(s, { creatorTimezone: timezone, gateways })}
                className={`py-2 px-1 rounded-xl text-xs font-mono font-bold transition-all text-center ${s.isAvailable
                  ? "bg-surface-container-high/80 hover:bg-primary hover:text-on-primary text-on-surface border border-outline-variant/35 cursor-pointer"
                  : "bg-surface-container-low/40 text-on-surface-variant/30 border border-outline-variant/10 cursor-not-allowed line-through"
                  }`}
              >
                {s.startTime}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
