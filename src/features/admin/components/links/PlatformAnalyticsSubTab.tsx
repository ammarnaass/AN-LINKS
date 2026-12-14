"use client";

import React, { useState, useEffect, useCallback } from "react";
import { AdminPlatformAnalyticsResponse } from "../../types/admin.types";
import { AppCard, AppButton } from "@/shared/ui";
import { getFontClass, toIntlLocale, useTranslation } from "@/shared/i18n";
import { Link2, MousePointerClick, Layers, RefreshCw } from "lucide-react";
import { AnalyticsDeviceCountryCards } from "./AnalyticsDeviceCountryCards";
import { PlatformAnalyticsCharts } from "./PlatformAnalyticsCharts";
import { fetchAdminLinkAnalytics } from "../../services/admin-content.client";

export function PlatformAnalyticsSubTab() {
  const { t, locale, direction } = useTranslation();
  const intlLocale = toIntlLocale(locale);
  const fontClass = getFontClass(locale);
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

  if (isLoading && !data) {
    return (
      <div className={`p-12 text-center text-on-surface-variant ${fontClass}`} dir={direction}>
        <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-primary" />
        <span>{t("admin.links.anLoading")}</span>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className={`p-4 rounded-xl bg-error/10 text-error border border-error/20 text-xs ${fontClass}`} dir={direction}>
        {error}
      </div>
    );
  }

  const {
    totalLinks = 0,
    totalClicks = 0,
    activePlatformsCount = 0,
    platformBreakdown = [],
    deviceBreakdown = [],
    countryBreakdown = [],
    topLinks = [],
  } = data || {};

  return (
    <div className={`space-y-6 ${fontClass}`} dir={direction}>
      <div className="flex items-center justify-between bg-surface-container-low p-4 rounded-2xl border border-outline-variant/30">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-on-surface">{t("admin.links.anTitle")}</h2>
          <p className="text-xs text-on-surface-variant">{t("admin.links.anSubtitle")}</p>
        </div>
        <AppButton variant="ghost" size="sm" onClick={fetchAnalytics} disabled={isLoading} leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />}>
          {t("admin.shell.refresh")}
        </AppButton>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <AppCard className="p-4 sm:p-5 flex items-center justify-between border-primary/30">
          <div className="flex flex-col">
            <span className="text-xs font-semibold text-on-surface-variant mb-1">{t("admin.links.anTotalLinks")}</span>
            <span className="text-2xl font-bold text-on-surface font-mono">{totalLinks.toLocaleString(intlLocale)}</span>
          </div>
          <div className="p-3 rounded-xl bg-primary/10 text-primary"><Link2 className="w-5 h-5" /></div>
        </AppCard>

        <AppCard className="p-4 sm:p-5 flex items-center justify-between border-emerald-500/30">
          <div className="flex flex-col">
            <span className="text-xs font-semibold text-on-surface-variant mb-1">{t("admin.links.anTotalClicks")}</span>
            <span className="text-2xl font-bold text-on-surface font-mono">{totalClicks.toLocaleString(intlLocale)}</span>
          </div>
          <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-400"><MousePointerClick className="w-5 h-5" /></div>
        </AppCard>

        <AppCard className="p-4 sm:p-5 flex items-center justify-between border-secondary/30">
          <div className="flex flex-col">
            <span className="text-xs font-semibold text-on-surface-variant mb-1">{t("admin.links.anActivePlatforms")}</span>
            <span className="text-2xl font-bold text-on-surface font-mono">{activePlatformsCount.toLocaleString(intlLocale)}</span>
          </div>
          <div className="p-3 rounded-xl bg-secondary/10 text-secondary"><Layers className="w-5 h-5" /></div>
        </AppCard>
      </div>

      <PlatformAnalyticsCharts
        platformBreakdown={platformBreakdown}
        topLinks={topLinks}
        totalClicks={totalClicks}
        intlLocale={intlLocale}
        t={t}
      />

      <AnalyticsDeviceCountryCards deviceBreakdown={deviceBreakdown} countryBreakdown={countryBreakdown} />
    </div>
  );
}
