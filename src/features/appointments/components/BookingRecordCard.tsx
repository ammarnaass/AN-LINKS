"use client";

import React from "react";
import {
  Video,
  Calendar as CalendarIcon,
  XCircle,
  CheckCircle2,
  User,
  Phone,
  Mail,
  MessageSquare,
} from "lucide-react";
import { toIntlLocale, useTranslation } from "@/shared/i18n";
import { AppBadge } from "@/shared/ui/AppBadge";
import type { BookingRecord } from "../types/booking-records.types";

interface BookingRecordCardProps {
  booking: BookingRecord;
  creatorTimezone: string;
  updating: boolean;
  onComplete: (id: string) => void;
  onRequestCancel: (booking: BookingRecord) => void;
}

export function BookingRecordCard({
  booking: b,
  creatorTimezone,
  updating,
  onComplete,
  onRequestCancel,
}: BookingRecordCardProps) {
  const { t, locale } = useTranslation();
  const intlLocale = toIntlLocale(locale);
  const start = new Date(b.startTime);
  const isConfirmed = b.status === "CONFIRMED";
  const isCompleted = b.status === "COMPLETED";
  const isCancelled = b.status === "CANCELLED";
  const variant = isConfirmed ? "primary" : isCompleted ? "success" : isCancelled ? "error" : "warning";
  const statusText = isConfirmed
    ? t("appointments.statusConfirmed")
    : isCompleted
      ? t("appointments.statusCompleted")
      : isCancelled
        ? t("appointments.statusCancelled")
        : t("appointments.statusPending");

  return (
    <div className="p-4 rounded-2xl border border-outline-variant/25 bg-surface-container/35 hover:border-outline-variant/50 transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-4">
      <div className="space-y-1.5 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-bold text-sm text-on-surface flex items-center gap-1.5">
            <User className="w-3.5 h-3.5 text-primary" /> {b.clientName}
          </span>
          <AppBadge variant={variant} className="text-[10px]">
            {statusText}
          </AppBadge>
          {b.service && (
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-surface-container-high text-primary font-medium">
              {b.service.title} ({b.service.durationMinutes} {t("appointments.minuteShort")})
            </span>
          )}
          {(b.amountPaid ?? 0) > 0 && (
            <span className="text-[11px] font-bold text-on-surface">
              • {b.amountPaid} {b.service?.currency || "SAR"} ({b.gatewayCode || t("appointments.paidFallback")})
            </span>
          )}
        </div>

        <div className="flex items-center gap-4 text-xs text-on-surface-variant flex-wrap">
          <span className="flex items-center gap-1">
            <Mail className="w-3 h-3 text-outline" /> {b.clientEmail}
          </span>
          {b.clientPhone && (
            <span className="flex items-center gap-1">
              <Phone className="w-3 h-3 text-outline" /> {b.clientPhone}
            </span>
          )}
          <span className="flex items-center gap-1 text-on-surface font-semibold">
            <CalendarIcon className="w-3 h-3 text-amber-500" />
            {start.toLocaleString(intlLocale, {
              timeZone: creatorTimezone,
              weekday: "short",
              day: "numeric",
              month: "short",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
        </div>

        {b.clientNotes && (
          <p className="text-[11px] text-on-surface-variant bg-surface-container-high/50 px-2.5 py-1.5 rounded-lg flex items-start gap-1.5">
            <MessageSquare className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
            <span>{b.clientNotes}</span>
          </p>
        )}
      </div>

      <div className="flex items-center gap-2 flex-wrap self-end lg:self-center">
        {b.meetingUrl && !isCancelled && (
          <a
            href={b.meetingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-primary/15 text-primary hover:bg-primary/25 transition-all"
          >
            <Video className="w-3.5 h-3.5" /> {t("appointments.joinMeeting")}
          </a>
        )}
        <a
          href={`/api/appointments/${b.id}/calendar`}
          download
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs bg-surface-container-high text-on-surface-variant hover:text-on-surface transition-all"
        >
          <CalendarIcon className="w-3.5 h-3.5" /> .ics
        </a>
        {isConfirmed && (
          <>
            <button
              disabled={updating}
              onClick={() => onComplete(b.id)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-500/15 text-emerald-500 hover:bg-emerald-500/25 transition-all cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" /> {t("appointments.completeBtn")}
            </button>
            <button
              disabled={updating}
              onClick={() => onRequestCancel(b)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-error/10 text-error hover:bg-error/20 transition-all cursor-pointer"
            >
              <XCircle className="w-3.5 h-3.5" /> {t("appointments.cancelBtn")}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
