"use client";

import { useEffect, useState } from "react";
import { AdminOAuthProviderDTO, OAuthProviderKey } from "../types/oauth.types";
import { ProviderFormState } from "../components/oauth/OAuthProviderCard";
import { fetchAdminOAuthProviders, saveAdminOAuthProvider } from "../services/admin-ops.client";

/** Manage OAuth provider configs, form hydration, single/bulk visibility toggles & copy states. */
export function useAdminOAuthProviders(t: (key: string) => string) {
  const [providers, setProviders] = useState<AdminOAuthProviderDTO[]>([]);
  const [forms, setForms] = useState<Record<string, ProviderFormState>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [cardErrors, setCardErrors] = useState<Record<string, string | null>>({});

  const hydrateForms = (list: AdminOAuthProviderDTO[]) => {
    const next: Record<string, ProviderFormState> = {};
    for (const p of list) {
      next[p.provider] = {
        isEnabled: p.isEnabled,
        showWhenDisabled: p.showWhenDisabled !== false,
        clientId: p.clientId || "",
        clientSecret: "",
        teamId: p.extraConfig?.teamId || "",
        keyId: p.extraConfig?.keyId || "",
      };
    }
    setForms(next);
  };

  useEffect(() => {
    fetchAdminOAuthProviders()
      .then(({ ok, data }) => {
        if (ok && data.success && Array.isArray(data.providers)) {
          setProviders(data.providers);
          hydrateForms(data.providers);
        }
      })
      .catch(() => setGlobalError(t("admin.oauth.loadError")))
      .finally(() => setIsLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const persistProvider = async (
    providerKey: OAuthProviderKey,
    payload: { isEnabled: boolean; showWhenDisabled: boolean; form?: ProviderFormState }
  ) => {
    setGlobalError(null);
    setCardErrors((prev) => ({ ...prev, [providerKey]: null }));
    setSavingKey(providerKey);

    try {
      const { ok, data } = await saveAdminOAuthProvider({
        provider: providerKey,
        isEnabled: payload.isEnabled,
        showWhenDisabled: payload.showWhenDisabled,
        clientId: payload.form?.clientId,
        clientSecret: payload.form?.clientSecret || undefined,
        extraConfig:
          providerKey === "apple" && payload.form
            ? { teamId: payload.form.teamId, keyId: payload.form.keyId }
            : undefined,
      });
      if (!ok || !data.success || !data.providers) {
        setCardErrors((prev) => ({ ...prev, [providerKey]: data.error || t("admin.oauth.saveError") }));
        return;
      }
      setProviders(data.providers);
      hydrateForms(data.providers);
      setSavedKey(providerKey);
      setTimeout(() => setSavedKey(null), 2500);
    } catch {
      setCardErrors((prev) => ({ ...prev, [providerKey]: t("admin.oauth.networkError") }));
    } finally {
      setSavingKey(null);
    }
  };

  const handleSaveProvider = (providerKey: OAuthProviderKey, overrideEnabled?: boolean) => {
    const form = forms[providerKey];
    if (!form) return;
    const isEnabled = overrideEnabled !== undefined ? overrideEnabled : form.isEnabled;
    void persistProvider(providerKey, { isEnabled, showWhenDisabled: form.showWhenDisabled, form });
  };

  const handleToggleVisibility = (providerKey: OAuthProviderKey, showWhenDisabled: boolean) => {
    const form = forms[providerKey];
    if (!form) return;
    setForms((prev) => ({ ...prev, [providerKey]: { ...form, showWhenDisabled } }));
    void persistProvider(providerKey, { isEnabled: form.isEnabled, showWhenDisabled, form });
  };

  const handleBulkVisibility = async (showWhenDisabled: boolean) => {
    const disabledList = providers.filter((p) => !p.isEnabled);
    if (disabledList.length === 0) return;
    setSavingKey("bulk");
    try {
      let latest: AdminOAuthProviderDTO[] | null = null;
      for (const p of disabledList) {
        const { ok, data } = await saveAdminOAuthProvider({
          provider: p.provider,
          isEnabled: false,
          showWhenDisabled,
        });
        if (ok && data.success && data.providers) latest = data.providers;
      }
      if (latest) {
        setProviders(latest);
        hydrateForms(latest);
      }
    } finally {
      setSavingKey(null);
    }
  };

  const handleCopyCallback = (provider: OAuthProviderKey, url: string) => {
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedKey(provider);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  return {
    providers, forms, setForms, isLoading, savingKey, savedKey, copiedKey,
    globalError, cardErrors, setCardErrors, handleSaveProvider, handleToggleVisibility,
    handleBulkVisibility, handleCopyCallback,
  };
}
