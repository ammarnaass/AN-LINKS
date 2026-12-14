"use client";

import { useEffect, useState } from "react";
import { useTranslation } from "@/shared/i18n";
import { fetchWhatsAppSettings, updateWhatsAppAlerts } from "../services/settings-ai.client";

/** Manages creator WhatsApp alert configuration loading and toggling. */
export function useWhatsAppSettings() {
  const { t } = useTranslation();
  const [enabled, setEnabled] = useState(false);
  const [configured, setConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    fetchWhatsAppSettings()
      .then(({ ok, data }) => {
        if (ok && data.success) {
          setEnabled(Boolean(data.whatsappAlertsEnabled));
          setConfigured(Boolean(data.configured));
        } else {
          setStatusMessage({ type: "error", text: data.error || t("settings.waLoadErr") });
        }
      })
      .catch(() => setStatusMessage({ type: "error", text: t("settings.waLoadNetErr") }))
      .finally(() => setLoading(false));
  }, [t]);

  async function handleToggle(nextValue: boolean) {
    setSaving(true);
    setStatusMessage(null);
    try {
      const { ok, data } = await updateWhatsAppAlerts(nextValue);
      if (ok && data.success) {
        setEnabled(Boolean(data.whatsappAlertsEnabled));
        setStatusMessage({
          type: "success",
          text: data.whatsappAlertsEnabled ? t("settings.waEnabledMsg") : t("settings.waDisabledMsg"),
        });
      } else {
        setStatusMessage({ type: "error", text: data.error || t("settings.waSaveErr") });
      }
    } catch {
      setStatusMessage({ type: "error", text: t("settings.waSaveNetErr") });
    } finally {
      setSaving(false);
    }
  }

  return { enabled, configured, loading, saving, statusMessage, handleToggle };
}
