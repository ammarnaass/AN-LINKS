"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "@/shared/i18n";
import { AdminPlatformAnalyticsResponse } from "../types/admin.types";
import { fetchAdminLinkAnalytics } from "../services/admin-content.client";

/** Fetches aggregate admin link analytics breakdown data. */
export function usePlatformAnalytics() {
  const { t } = useTranslation();
  const [data, setData] = useState<AdminPlatformAnalyticsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAnalytics = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const { ok, data: json } = await fetchAdminLinkAnalytics();
      if (!ok || !json.success) {
        throw new Error(json.error || t("admin.links.anFetchError"));
      }
      setData((json.data || json) as AdminPlatformAnalyticsResponse);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t("admin.links.anLoadError"));
    } finally {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  return { data, isLoading, error, fetchAnalytics };
}
