"use client";

import React from "react";
import { Calendar, Clock, Video, Phone, MapPin, ExternalLink, Globe } from "lucide-react";
import { getFontClass, toIntlLocale, useTranslation } from "@/shared/i18n";
import { ConsultationServiceItem } from "../types/appointments.types";

export interface PortalBookingData {
  id: string;
  clientName: string;
  clientEmail: string;
  clientNotes?: string | null;
  startTime: string;
  endTime: string;
  status: string;
  amountPaid: number;
  currency: string;
  meetingUrl?: string | null;
  rescheduleCount: number;
  cancelReason?: string | null;
  service: ConsultationServiceItem;
  creator: {
    username: string;
    displayName: string;
    avatarUrl?: string | null;
    timezone: string;
  };
}

interface ClientBookingSummaryCardProps {
  booking: PortalBookingData;
  calendarUrls: { google?: string; outlook?: string; ics?: string };
}

export function ClientBookingSummaryCard({
  booking,
  calendarUrls,
}: ClientBookingSummaryCardProps) {
  const { locale, t } = useTranslation();
  const intlLocale = toIntlLocale(locale);
  const start = new Date(booking.startTime);
  const isConfirmed = booking.status === "CONFIRMED";
  const mType = booking.service.meetingType || "ONLINE";

  return (
    <>
      <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-2 text-xs">
        <div className="flex items-center gap-2 font-bold text-on-surface">
          <Calendar className="w-4 h-4 text-primary" />
          <span>
            {start.toLocaleDateString(intlLocale, {
              timeZone: booking.creator.timezone,
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </span>
        </div>
        <div className="flex items-center gap-2 font-mono font-bold text-amber-500">
          <Clock className="w-4 h-4" />
          <span>
            {start.toLocaleTimeString(intlLocale, {
              timeZone: booking.creator.timezone,
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
          <span className={`text-on-surface-variant ${getFontClass(locale)} text-[11px] flex items-center gap-1`}>
            (<Globe className="w-3 h-3" /> {booking.creator.timezone})
          </span>
        </div>
        <div className="text-on-surface-variant pt-1">
          {t("portals.bookingPortal.clientLabel")} <strong className="text-on-surface">{booking.clientName}</strong> •{" "}
          {booking.amountPaid > 0
            ? `${booking.amountPaid} ${booking.currency}`
            : t("portals.bookingPortal.freeConsultation")}
        </div>
        {booking.cancelReason && (
          <p className="text-error text-[11px] pt-1">
            {t("portals.bookingPortal.cancelReasonPrefix")} {booking.cancelReason}
          </p>
        )}
      </div>

      {isConfirmed && mType === "ONLINE" && booking.meetingUrl && (
        <a
          href={booking.meetingUrl}
          target="_blank"
          rel="noopener noreferrer"
          referrerPolicy="no-referrer"
          className="w-full py-2.5 px-4 rounded-xl bg-primary text-on-primary font-bold text-xs flex items-center justify-center gap-2 shadow-md"
        >
          <Video className="w-4 h-4" /> {t("portals.bookingPortal.joinMeeting")}
        </a>
      )}

      {isConfirmed && mType === "PHONE" && (
        <div className="p-3 rounded-xl bg-surface-container-low border border-outline-variant/25 text-xs flex items-center gap-2">
          <Phone className="w-4 h-4 text-primary shrink-0" />
          <span>{t("portals.bookingPortal.phoneNotice")}</span>
        </div>
      )}

      {isConfirmed && mType === "IN_PERSON" && (
        <div className="p-3 rounded-xl bg-surface-container-low border border-outline-variant/25 text-xs space-y-1">
          <div className="font-bold flex items-center gap-1.5 text-primary">
            <MapPin className="w-4 h-4" /> {t("portals.bookingPortal.inPersonTitle")}
          </div>
          <p className="text-on-surface-variant">
            {booking.service.meetingLocation || t("portals.bookingPortal.inPersonFallback")}
          </p>
        </div>
      )}

      {isConfirmed && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {calendarUrls.google && (
            <a
              href={calendarUrls.google}
              target="_blank"
              rel="noopener noreferrer"
              referrerPolicy="no-referrer"
              className="px-3 py-1.5 rounded-lg bg-surface-container-high text-xs font-semibold flex items-center gap-1"
            >
              Google Calendar <ExternalLink className="w-3 h-3" />
            </a>
          )}
          {calendarUrls.outlook && (
            <a
              href={calendarUrls.outlook}
              target="_blank"
              rel="noopener noreferrer"
              referrerPolicy="no-referrer"
              className="px-3 py-1.5 rounded-lg bg-surface-container-high text-xs font-semibold flex items-center gap-1"
            >
              Outlook <ExternalLink className="w-3 h-3" />
            </a>
          )}
          {calendarUrls.ics && (
            <a
              href={calendarUrls.ics}
              download
              className="px-3 py-1.5 rounded-lg bg-surface-container-high text-xs font-semibold flex items-center gap-1"
            >
              <Calendar className="w-3 h-3" /> {t("portals.bookingPortal.downloadIcs")}
            </a>
          )}
        </div>
      )}
    </>
  );
}
