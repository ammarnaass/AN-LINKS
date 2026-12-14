"use client";

import React from "react";
import { Calendar, ExternalLink, RefreshCw, ShieldCheck, Video } from "lucide-react";
import { useTranslation } from "@/shared/i18n";

export function GoogleCalendarUnlinkedPanel({
  actionLoading,
  onConnect,
}: {
  actionLoading: boolean;
  onConnect: () => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="p-3.5 rounded-xl bg-surface-container-high border border-outline-variant/20 space-y-1.5">
          <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
            <Calendar className="w-4 h-4" />
          </div>
          <h5 className="text-xs font-bold text-on-surface">{t("appointments.gcalFeat1Title")}</h5>
          <p className="text-[11px] text-on-surface-variant leading-relaxed">{t("appointments.gcalFeat1Desc")}</p>
        </div>

        <div className="p-3.5 rounded-xl bg-surface-container-high border border-outline-variant/20 space-y-1.5">
          <div className="w-7 h-7 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-500">
            <Video className="w-4 h-4" />
          </div>
          <h5 className="text-xs font-bold text-on-surface">{t("appointments.gcalFeat2Title")}</h5>
          <p className="text-[11px] text-on-surface-variant leading-relaxed">{t("appointments.gcalFeat2Desc")}</p>
        </div>

        <div className="p-3.5 rounded-xl bg-surface-container-high border border-outline-variant/20 space-y-1.5">
          <div className="w-7 h-7 rounded-lg bg-blue-500/10 flex items-center justify-center text-blue-500">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <h5 className="text-xs font-bold text-on-surface">{t("appointments.gcalFeat3Title")}</h5>
          <p className="text-[11px] text-on-surface-variant leading-relaxed">{t("appointments.gcalFeat3Desc")}</p>
        </div>
      </div>

      <div className="pt-2 flex justify-start">
        <button
          onClick={onConnect}
          disabled={actionLoading}
          className="px-5 py-3 rounded-xl bg-primary text-on-primary text-xs sm:text-sm font-bold shadow-md hover:bg-primary/90 transition-all flex items-center gap-2 cursor-pointer"
        >
          {actionLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ExternalLink className="w-4 h-4" />}
          <span>{t("appointments.gcalConnectNowBtn")}</span>
        </button>
      </div>
    </div>
  );
}
