"use client";

import React from "react";
import { Calendar, CheckCircle2, ExternalLink, RefreshCw, ShieldCheck, Unlink, Video } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import type { CalendarIntegrationDTO } from "../types/calendar-sync.types";

export function GoogleCalendarConnectedPanel({
  integration,
  actionLoading,
  onRefresh,
  onRequestDisconnect,
}: {
  integration: CalendarIntegrationDTO;
  actionLoading: boolean;
  onRefresh: () => void;
  onRequestDisconnect: () => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="p-3.5 rounded-xl bg-surface-container-high border border-outline-variant/20 space-y-1">
          <span className="text-[11px] text-on-surface-variant font-medium">{t("appointments.gcalLinkedEmail")}</span>
          <p className="text-xs font-bold text-on-surface break-all">{integration.email || t("appointments.gcalAccountFallback")}</p>
        </div>
        <div className="p-3.5 rounded-xl bg-surface-container-high border border-outline-variant/20 space-y-1">
          <span className="text-[11px] text-on-surface-variant font-medium">{t("appointments.gcalFreeBusyLabel")}</span>
          <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" /> {t("appointments.gcalFreeBusyActive")}
          </p>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/20 space-y-2">
        <h4 className="text-xs font-bold text-on-surface flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-primary" /> {t("appointments.gcalActiveFeaturesTitle")}
        </h4>
        <ul className="text-xs text-on-surface-variant space-y-1.5 list-disc list-inside">
          <li>{t("appointments.gcalFeature1")}</li>
          <li>{t("appointments.gcalFeature2")}</li>
          <li>{t("appointments.gcalFeature3")}</li>
        </ul>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <button
          onClick={onRefresh}
          disabled={actionLoading}
          className="px-3.5 py-2 rounded-xl border border-outline-variant/30 text-xs font-medium text-on-surface hover:bg-surface-container-high transition-all flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" /> {t("appointments.gcalRefreshStatus")}
        </button>
        <button
          onClick={onRequestDisconnect}
          disabled={actionLoading}
          className="px-3.5 py-2 rounded-xl bg-error/10 hover:bg-error/20 border border-error/30 text-xs font-bold text-error transition-all flex items-center gap-1.5 cursor-pointer"
        >
          <Unlink className="w-3.5 h-3.5" /> {t("appointments.gcalDisconnectBtn")}
        </button>
      </div>
    </div>
  );
}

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
