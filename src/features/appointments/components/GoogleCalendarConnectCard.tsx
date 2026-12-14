"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Calendar, AlertCircle, RefreshCw } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { ConfirmActionModal } from "@/shared/ui";
import { CalendarIntegrationDTO } from "../types/calendar-sync.types";
import {
  connectGoogleCalendar,
  disconnectGoogleCalendar,
  fetchGoogleCalendarStatus,
} from "../services/appointments.client";
import { GoogleCalendarConnectedPanel } from "./GoogleCalendarConnectedPanel";
import { GoogleCalendarUnlinkedPanel } from "./GoogleCalendarUnlinkedPanel";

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
      const { ok, data } = await fetchGoogleCalendarStatus();
      if (ok && data.success) {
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
      const { data } = await connectGoogleCalendar();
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
      const { data } = await disconnectGoogleCalendar();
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
        <GoogleCalendarConnectedPanel
          integration={integration}
          actionLoading={actionLoading}
          onRefresh={fetchStatus}
          onRequestDisconnect={() => setConfirmDisconnectOpen(true)}
        />
      ) : (
        <GoogleCalendarUnlinkedPanel actionLoading={actionLoading} onConnect={handleConnect} />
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
