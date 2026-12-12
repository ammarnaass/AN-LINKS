"use client";

import React, { useState, useEffect, useCallback } from "react";
import { AdminPlatformAnalyticsResponse } from "@/features/admin/types/admin.types";
import { AppCard, AppButton } from "@/shared/ui";
import { getFontClass, toIntlLocale, useTranslation } from "@/shared/i18n";
import { Link2, MousePointerClick, Layers, RefreshCw } from "lucide-react";
import { AnalyticsDeviceCountryCards } from "./AnalyticsDeviceCountryCards";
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <AppCard className="space-y-4">
          <h3 className="text-xs sm:text-sm font-bold text-on-surface flex items-center gap-2">
            <Layers className="w-4 h-4 text-primary" />
            <span>{t("admin.links.anPlatformDist")}</span>
          </h3>
          {platformBreakdown.length === 0 ? (
            <p className="text-xs text-on-surface-variant py-4">{t("admin.links.anNoPlatformStats")}</p>
          ) : (
            <div className="space-y-3">
              {platformBreakdown.slice(0, 8).map((p) => {
                const percentage = totalClicks > 0 ? Math.round((p.clicks / totalClicks) * 100) : 0;
                return (
                  <div key={p.slug} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: p.brandColor }} />
                        <span className="font-bold text-on-surface">{p.nameAr}</span>
                        <span className="text-[10px] text-on-surface-variant font-mono">
                          ({p.linksCount} {t("admin.links.anLinkSingular")})
                        </span>
                      </div>
                      <span className="font-mono font-bold text-on-surface">
                        {t("admin.links.anClicksSummary").replace("{clicks}", p.clicks.toLocaleString(intlLocale)).replace("{pct}", String(percentage))}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-surface-container-high overflow-hidden">
                      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${percentage}%`, backgroundColor: p.brandColor || "#4EDEA3" }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </AppCard>

        <AppCard className="space-y-4">
          <h3 className="text-xs sm:text-sm font-bold text-on-surface flex items-center gap-2">
            <MousePointerClick className="w-4 h-4 text-emerald-400" />
            <span>{t("admin.links.anTopLinks")}</span>
          </h3>
          {topLinks.length === 0 ? (
            <p className="text-xs text-on-surface-variant py-4">{t("admin.links.anNoClicks")}</p>
          ) : (
            <div className="divide-y divide-outline-variant/20">
              {topLinks.slice(0, 6).map((l, index) => (
                <div key={l.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-5 h-5 rounded-md bg-surface-container-high font-mono font-bold flex items-center justify-center text-[10px] text-on-surface-variant shrink-0">
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="font-bold text-on-surface truncate" title={l.title}>{l.title}</p>
                      <span className="text-[11px] text-on-surface-variant font-mono" dir="ltr">@{l.username}</span>
                    </div>
                  </div>
                  <span className="font-mono font-bold text-primary shrink-0">
                    {t("admin.links.anClickUnit").replace("{count}", l.clicksCount.toLocaleString(intlLocale))}
                  </span>
                </div>
              ))}
            </div>
          )}
        </AppCard>
      </div>

      <AnalyticsDeviceCountryCards deviceBreakdown={deviceBreakdown} countryBreakdown={countryBreakdown} />
    </div>
  );
}
