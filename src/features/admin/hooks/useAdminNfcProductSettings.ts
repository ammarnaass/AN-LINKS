"use client";

import { useCallback, useEffect, useState } from "react";
import type { NfcProductConfig } from "@/shared/types/nfc-product-config.types";
import {
  DEFAULT_NFC_PRODUCT_CONFIG,
  validateNfcProductConfigInput,
} from "@/shared/utils/nfc-product-config.schema";
import {
  fetchAdminNfcProductConfig,
  updateAdminNfcProductConfig,
} from "../services/admin-ops.client";

export function useAdminNfcProductSettings(t: (key: string) => string) {
  const [draft, setDraft] = useState<NfcProductConfig>(() => structuredClone(DEFAULT_NFC_PRODUCT_CONFIG));
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [configVersion, setConfigVersion] = useState("");
  const [activeCurrencies, setActiveCurrencies] = useState<string[]>(["SAR", "USD", "AED", "EUR"]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [savedMsg, setSavedMsg] = useState("");

  const loadConfig = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetchAdminNfcProductConfig();
      if (!res.ok || !res.data.success || !res.data.config) {
        setError(res.data?.error || t("admin.nfcProduct.loadError"));
        return;
      }
      setDraft(res.data.config);
      setUpdatedAt(res.data.updatedAt ?? null);
      setConfigVersion(res.data.configVersion ?? "");
      if (Array.isArray(res.data.activeCurrencies) && res.data.activeCurrencies.length > 0) {
        setActiveCurrencies(res.data.activeCurrencies);
      }
    } catch {
      setError(t("admin.nfcProduct.loadError"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const handleSave = useCallback(async () => {
    setError("");
    setSavedMsg("");
    const check = validateNfcProductConfigInput(draft);
    if (!check.valid) {
      setError(check.error);
      return;
    }
    setSaving(true);
    try {
      const res = await updateAdminNfcProductConfig({
        config: check.config,
        expectedUpdatedAt: updatedAt,
      });
      if (!res.ok || !res.data.success || !res.data.config) {
        setError(res.data?.error || t("admin.nfcProduct.saveError"));
        if (res.status === 409) void loadConfig();
        return;
      }
      setDraft(res.data.config);
      setUpdatedAt(res.data.updatedAt ?? null);
      setConfigVersion(res.data.configVersion ?? "");
      setSavedMsg(t("admin.nfcProduct.savedSuccess"));
    } catch {
      setError(t("admin.nfcProduct.saveError"));
    } finally {
      setSaving(false);
    }
  }, [draft, updatedAt, loadConfig, t]);

  const resetToDefaults = useCallback(() => {
    setDraft(structuredClone(DEFAULT_NFC_PRODUCT_CONFIG));
    setSavedMsg("");
    setError("");
  }, []);

  return {
    draft,
    setDraft,
    configVersion,
    activeCurrencies,
    loading,
    saving,
    error,
    savedMsg,
    handleSave,
    resetToDefaults,
  };
}
