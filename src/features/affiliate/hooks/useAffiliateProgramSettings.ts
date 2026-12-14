"use client";

import type React from "react";
import { useEffect, useState } from "react";
import { useTranslation } from "@/shared/i18n";
import { CreatorAffiliateProgramDTO } from "../types/creator-affiliate.types";
import { fetchAffiliateProgramSettings, saveAffiliateProgramSettings } from "../services/affiliate.client";

/** Manages creator affiliate program configuration loading and saving. */
export function useAffiliateProgramSettings() {
  const { t } = useTranslation();
  const [isEnabled, setIsEnabled] = useState(true);
  const [rate, setRate] = useState("20");
  const [cookieDays, setCookieDays] = useState("30");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchAffiliateProgramSettings()
      .then(({ ok, data }) => {
        if (!active) return;
        if (ok && data.success && data.program) {
          const loadedProgram = data.program as CreatorAffiliateProgramDTO;
          setIsEnabled(Boolean(loadedProgram.isEnabled));
          setRate(String(loadedProgram.defaultCommissionRate ?? 20));
          setCookieDays(String(loadedProgram.cookieDurationDays ?? 30));
        } else {
          setError(data.error || t("affiliate.loadProgramError"));
        }
      })
      .catch(() => {
        if (active) setError(t("affiliate.loadProgramNetworkError"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [t]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    setError(null);
    try {
      const { ok, data } = await saveAffiliateProgramSettings({
        isEnabled,
        defaultCommissionRate: Number(rate),
        cookieDurationDays: Number(cookieDays),
      });
      if (ok && data.success) {
        setMsg(t("affiliate.saveProgramSuccess"));
      } else {
        setError(data.error || t("affiliate.saveProgramError"));
      }
    } catch {
      setError(t("affiliate.saveProgramNetworkError"));
    } finally {
      setSaving(false);
    }
  };

  return {
    isEnabled,
    setIsEnabled,
    rate,
    setRate,
    cookieDays,
    setCookieDays,
    saving,
    loading,
    msg,
    error,
    handleSave,
  };
}
