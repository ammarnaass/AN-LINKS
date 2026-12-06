"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Calendar, CheckCircle2, AlertCircle, RefreshCw, Unlink, ExternalLink, Video, ShieldCheck } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { ConfirmActionModal } from "@/shared/ui";
import { CalendarIntegrationDTO } from "../types/calendar-sync.types";

export function GoogleCalendarConnectCard() {
  const { t } = useTranslation();
  const [integration, setIntegration] = useState<CalendarIntegrationDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [confirmDisconnectOpen, setConfirmDisconnectOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchStatus = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch("/api/appointments/calendar/status");
      const data = await res.json();
      if (res.ok && data.success) {
        setIntegration(data.status || data.integration || null);
      } else {
        setError(data.error || t("appointments.gcalFetchError"));
      }
    } catch {
      setError(t("appointments.gcalNetError"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const handleConnect = async () => {
    try {
      setActionLoading(true);
      setError(null);
      const res = await fetch("/api/appointments/calendar/connect");
      const data = await res.json();
      if (data.success && data.authUrl) {
        window.location.href = data.authUrl;
      } else {
        setError(data.error || t("appointments.gcalConnectError"));
        setActionLoading(false);
      }
    } catch {
      setError(t("appointments.gcalConnectNetError"));
      setActionLoading(false);
    }
  };

  const handleConfirmDisconnect = async () => {
    try {
      setActionLoading(true);
      setError(null);
      const res = await fetch("/api/appointments/calendar/disconnect", { method: "POST" });
      const data = await res.json();
      if (data.success) {
        setConfirmDisconnectOpen(false);
        await fetchStatus();
      } else {
        setError(data.error || t("appointments.gcalDisconnectError"));
      }
    } catch {
      setError(t("appointments.gcalDisconnectNetError"));
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="bg-surface-container border border-outline-variant/30 rounded-2xl p-5 sm:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
            <Calendar className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-bold text-on-surface">{t("appointments.gcalTitle")}</h3>
            <p className="text-xs text-on-surface-variant mt-0.5">{t("appointments.gcalSubtitle")}</p>
          </div>
        </div>

        {integration?.isConnected && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-bold self-start sm:self-auto">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            {t("appointments.gcalConnectedBadge")}
          </div>
        )}
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-error/10 border border-error/20 flex items-center gap-2.5 text-xs text-error">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="py-8 flex flex-col items-center justify-center gap-2 text-on-surface-variant text-xs">
          <RefreshCw className="w-5 h-5 animate-spin text-primary" />
          <span>{t("appointments.gcalChecking")}</span>
        </div>
      ) : integration?.isConnected ? (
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
              onClick={fetchStatus}
              disabled={actionLoading}
              className="px-3.5 py-2 rounded-xl border border-outline-variant/30 text-xs font-medium text-on-surface hover:bg-surface-container-high transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> {t("appointments.gcalRefreshStatus")}
            </button>
            <button
              onClick={() => setConfirmDisconnectOpen(true)}
              disabled={actionLoading}
              className="px-3.5 py-2 rounded-xl bg-error/10 hover:bg-error/20 border border-error/30 text-xs font-bold text-error transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Unlink className="w-3.5 h-3.5" /> {t("appointments.gcalDisconnectBtn")}
            </button>
          </div>
        </div>
      ) : (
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
              onClick={handleConnect}
              disabled={actionLoading}
              className="px-5 py-3 rounded-xl bg-primary text-on-primary text-xs sm:text-sm font-bold shadow-md hover:bg-primary/90 transition-all flex items-center gap-2 cursor-pointer"
            >
              {actionLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ExternalLink className="w-4 h-4" />}
              <span>{t("appointments.gcalConnectNowBtn")}</span>
            </button>
          </div>
        </div>
      )}

      <ConfirmActionModal
        isOpen={confirmDisconnectOpen}
        title={t("appointments.gcalDisconnectConfirmTitle")}
        description={t("appointments.gcalDisconnectConfirmDesc")}
        confirmLabel={t("appointments.gcalDisconnectBtn")}
        isLoading={actionLoading}
        onClose={() => setConfirmDisconnectOpen(false)}
        onConfirm={handleConfirmDisconnect}
      />
    </div>
  );
}
