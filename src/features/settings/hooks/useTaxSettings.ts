"use client";

import type React from "react";
import { useEffect, useState } from "react";
import { useTranslation } from "@/shared/i18n";
import { fetchTaxSettings, saveTaxVatNumber } from "../services/settings-commerce.client";

/** Manages creator VAT number loading and persistence. */
export function useTaxSettings() {
  const { t } = useTranslation();
  const [vatNumber, setVatNumber] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    fetchTaxSettings()
      .then(({ ok, data }) => {
        if (ok && data.success) {
          setVatNumber(data.vatNumber || "");
        } else {
          setErr(data.error || t("settings.taxLoadErr"));
        }
      })
      .catch(() => setErr(t("settings.taxLoadNetErr")))
      .finally(() => setLoading(false));
  }, [t]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      const { ok, data } = await saveTaxVatNumber(vatNumber);
      if (!ok || !data.success) {
        setErr(data.error || t("settings.taxSaveErr"));
        return;
      }
      setMsg(t("settings.taxSavedSuccess"));
    } catch {
      setErr(t("settings.taxSaveNetErr"));
    } finally {
      setSaving(false);
    }
  }

  return { vatNumber, setVatNumber, loading, saving, msg, err, handleSave };
}
