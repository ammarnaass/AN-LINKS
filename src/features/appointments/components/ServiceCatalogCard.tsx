"use client";

import React from "react";
import { Clock, DollarSign, MapPin, Pencil, Phone, Power, Trash2, Video } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { AppBadge } from "@/shared/ui/AppBadge";
import type { ConsultationServiceItem } from "../types/appointments.types";

function renderMeetingIcon(type?: string) {
  if (type === "PHONE") return <Phone className="w-3 h-3" />;
  if (type === "IN_PERSON") return <MapPin className="w-3 h-3" />;
  return <Video className="w-3 h-3" />;
}

export function ServiceCatalogCard({
  service: s,
  onToggleActive,
  onEdit,
  onDelete,
}: {
  service: ConsultationServiceItem;
  onToggleActive: (service: ConsultationServiceItem) => void;
  onEdit: (service: ConsultationServiceItem) => void;
  onDelete: (id: string) => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="p-5 rounded-2xl border border-outline-variant/25 bg-surface-container/40 flex flex-col justify-between hover:border-primary/40 transition-all">
      <div>
        <div className="flex items-center justify-between gap-2 mb-2">
          <h4 className="font-bold text-sm text-on-surface truncate">{s.title}</h4>
          <AppBadge variant={s.isActive ? "success" : "neutral"} className="text-[10px] shrink-0">
            {s.isActive ? t("appointments.serviceActive") : t("appointments.servicePaused")}
          </AppBadge>
        </div>
        {s.description && (
          <p className="text-xs text-on-surface-variant line-clamp-2 mb-3">{s.description}</p>
        )}
        <div className="flex items-center flex-wrap gap-2.5 text-xs text-on-surface-variant mt-2">
          <span className="flex items-center gap-1 font-medium">
            <Clock className="w-3.5 h-3.5 text-primary" /> {s.durationMinutes} {t("appointments.minuteShort")}
          </span>
          <span className="flex items-center gap-1 font-bold text-on-surface">
            <DollarSign className="w-3.5 h-3.5 text-amber-500" />
            {s.price === 0 ? t("appointments.freeLabel") : `${s.price} ${s.currency}`}
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-surface-container-high text-[10px] font-semibold">
            {renderMeetingIcon(s.meetingType)}
            {s.meetingType === "PHONE"
              ? t("appointments.tagPhone")
              : s.meetingType === "IN_PERSON"
                ? t("appointments.tagInPerson")
                : t("appointments.tagOnline")}
          </span>
          {(s.bufferMinutes ?? 0) > 0 && (
            <span className="text-[10px] text-on-surface-variant">
              {t("appointments.bufferPrefix")} {s.bufferMinutes}{t("appointments.minuteShort")}
            </span>
          )}
        </div>
      </div>
      <div className="mt-4 pt-3 border-t border-outline-variant/15 flex items-center justify-between gap-2">
        <button
          onClick={() => onToggleActive(s)}
          className="px-2.5 py-1 rounded-lg text-xs text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition flex items-center gap-1 cursor-pointer"
        >
          <Power className="w-3.5 h-3.5" /> {s.isActive ? t("appointments.pauseBtn") : t("appointments.activateBtn")}
        </button>
        <div className="flex items-center gap-1">
          <button
            onClick={() => onEdit(s)}
            className="p-1.5 rounded-lg text-on-surface-variant hover:text-primary hover:bg-primary/10 transition text-xs flex items-center gap-1 cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" /> {t("common.edit")}
          </button>
          <button
            onClick={() => onDelete(s.id)}
            className="p-1.5 rounded-lg text-on-surface-variant hover:text-error hover:bg-error/10 transition text-xs flex items-center gap-1 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" /> {t("common.delete")}
          </button>
        </div>
      </div>
    </div>
  );
}
