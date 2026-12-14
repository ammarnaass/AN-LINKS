"use client";

import { useEffect, useState } from "react";
import { getProviders, signIn } from "next-auth/react";
import { useTranslation } from "@/shared/i18n";
import { sanitizeCallbackUrl } from "../utils/auth-ui.utils";
import { fetchOAuthProviderStatuses } from "../services/auth-flows.client";

export type SupportedOAuthId = "google" | "facebook" | "apple";

export interface OAuthStatusItem {
  provider: SupportedOAuthId;
  label: string;
  isEnabled: boolean;
  showWhenDisabled: boolean;
}

const DEFAULT_STATUSES: OAuthStatusItem[] = [
  { provider: "google", label: "Google", isEnabled: false, showWhenDisabled: false },
  { provider: "facebook", label: "Facebook", isEnabled: false, showWhenDisabled: false },
  { provider: "apple", label: "Apple", isEnabled: false, showWhenDisabled: false },
];

/** Fetches OAuth provider availability and handles sign-in redirects. */
export function useOAuthButtons(
  initialStatuses?: OAuthStatusItem[],
  callbackUrl?: string
) {
  const { t } = useTranslation();
  const [statuses, setStatuses] = useState<OAuthStatusItem[]>(
    () => (initialStatuses && initialStatuses.length > 0 ? initialStatuses : DEFAULT_STATUSES)
  );
  const [loaded, setLoaded] = useState(
    () => Boolean(initialStatuses && initialStatuses.length > 0)
  );
  const [activeRedirect, setActiveRedirect] = useState<SupportedOAuthId | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (initialStatuses && initialStatuses.length > 0) return;

    Promise.allSettled([
      getProviders(),
      fetchOAuthProviderStatuses().then((r) => (r.ok ? (r.data as { providers?: OAuthStatusItem[] }) : null)),
    ])
      .then(([nextAuthRes, statusRes]) => {
        const providerMap: Record<string, unknown> =
          nextAuthRes.status === "fulfilled" && nextAuthRes.value
            ? (nextAuthRes.value as unknown as Record<string, unknown>)
            : {};
        const apiList: OAuthStatusItem[] =
          statusRes.status === "fulfilled" && Array.isArray(statusRes.value?.providers)
            ? statusRes.value.providers
            : DEFAULT_STATUSES;

        const merged = DEFAULT_STATUSES.map((base) => {
          const fromApi = apiList.find((x) => x.provider === base.provider);
          const isEnabled = Boolean(providerMap[base.provider] || fromApi?.isEnabled);
          const showWhenDisabled =
            fromApi && typeof fromApi.showWhenDisabled === "boolean"
              ? fromApi.showWhenDisabled
              : false;
          return { ...base, isEnabled, showWhenDisabled };
        });
        setStatuses(merged);
      })
      .finally(() => setLoaded(true));
  }, [initialStatuses]);

  const itemsToRender = statuses.filter((s) => s.isEnabled || s.showWhenDisabled);
  const hasAnyEnabled = itemsToRender.some((s) => s.isEnabled);
  const isSetupPending = loaded && !hasAnyEnabled;
  const targetCallbackUrl = sanitizeCallbackUrl(callbackUrl, "/dashboard");

  const handleClick = async (item: OAuthStatusItem) => {
    if (!item.isEnabled) {
      setNotice(t("auth.oauthUnavailable", { provider: item.label }));
      return;
    }
    setNotice(null);
    setActiveRedirect(item.provider);
    await signIn(item.provider, { callbackUrl: targetCallbackUrl });
  };

  return {
    itemsToRender,
    hasAnyEnabled,
    isSetupPending,
    activeRedirect,
    notice,
    handleClick,
  };
}
