"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "@/shared/i18n";
import { CalendarIntegrationDTO } from "../types/calendar-sync.types";
import {
  connectGoogleCalendar,
  disconnectGoogleCalendar,
  fetchGoogleCalendarStatus,
} from "../services/appointments.client";

/** Manages Google Calendar OAuth connection status, linking, and unlinking. */
export function useGoogleCalendarConnect() {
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

  return {
    integration,
    loading,
    actionLoading,
    confirmDisconnectOpen,
    setConfirmDisconnectOpen,
    error,
    fetchStatus,
    handleConnect,
    handleConfirmDisconnect,
  };
}
