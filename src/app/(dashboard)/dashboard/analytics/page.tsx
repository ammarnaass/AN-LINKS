"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  AnalyticsHeader,
  AnalyticsKpiCards,
  AnalyticsChart,
  TopLinksTable,
  TrafficSourcesTable,
  DevicesAndGeoBreakdown,
  TopLinkPerformance,
  fetchAnalyticsDashboard,
} from "@/features/analytics";
import { UserAnalyticsSummary } from "@/features/analytics/types/analytics.types";
import { RevenueFunnelCard } from "@/features/analytics/components/RevenueFunnelCard";
import { UtmClicksCard } from "@/features/analytics/components/UtmClicksCard";
import { BarChart3 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";

export default function AnalyticsPage() {
  const { locale, t } = useTranslation();
  const tRef = useRef(t);
  tRef.current = t;
  const [range, setRange] = useState<7 | 30>(7);
  const [analytics, setAnalytics] = useState<UserAnalyticsSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  useEffect(() => {
    setIsLoading(true);
    setFetchError(null);
    fetchAnalyticsDashboard(String(range))
      .then(({ ok, data }) => {
        if (ok && data?.success && data.analytics) {
          setAnalytics(data.analytics as UserAnalyticsSummary);
        } else {
          setFetchError(tRef.current("analytics.fetchError"));
        }
      })
      .catch(() => {
        setFetchError(tRef.current("analytics.networkError"));
      })
      .finally(() => setIsLoading(false));
  }, [range]);

  const totalViews = analytics?.totalViews ?? 0;
  const totalClicks = analytics?.totalClicks ?? 0;
  const ctr = analytics?.averageCtr ?? 0;

  const viewsSeries = analytics?.chartData.map((d) => ({ date: d.date, count: d.views })) || [];
  const clicksSeries = analytics?.chartData.map((d) => ({ date: d.date, count: d.clicks })) || [];

  const totalTopClicks = (analytics?.topLinks || []).reduce((acc, item) => acc + item.clicks, 0);
  const topLinks: TopLinkPerformance[] = (analytics?.topLinks || []).map((l, idx) => ({
    id: l.id,
    rank: idx + 1,
    title: l.title,
    badge: t("analytics.customLinkBadge"),
    badgeColor: "bg-primary/10 text-primary",
    icon: "link",
    iconColor: "bg-primary/15 text-primary",
    url: l.url,
    clicks: l.clicks,
    ctr: `${l.ctr}%`,
    barWidth: `${Math.min(100, Math.max(10, l.ctr))}%`,
    barColor: "bg-primary",
    clickShare: totalTopClicks > 0 ? `${Math.round((l.clicks / totalTopClicks) * 100)}%` : "0%",
    tag: idx === 0 ? t("analytics.topClickedTag") : t("analytics.activeTag"),
    tagColor: "text-primary",
  }));

  const handleExportCsv = () => {
    window.open(`/api/analytics/export?range=${range}&lang=${encodeURIComponent(locale)}`, "_blank");
  };

  if (isLoading) {
    return (
      <div className="space-y-8 animate-pulse">
        <div className="h-16 bg-surface-container-high rounded-2xl" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="h-28 bg-surface-container-low rounded-2xl" />
          <div className="h-28 bg-surface-container-low rounded-2xl" />
          <div className="h-28 bg-surface-container-low rounded-2xl" />
        </div>
        <div className="h-72 bg-surface-container-low rounded-2xl" />
      </div>
    );
  }

  const isEmpty = totalViews === 0 && totalClicks === 0 && topLinks.length === 0;

  return (
    <div className="space-y-8">
      <AnalyticsHeader
        range={range}
        onRangeChange={setRange}
        onExportCsv={handleExportCsv}
      />

      {fetchError && (
        <div className="p-3.5 rounded-2xl bg-error/10 border border-error/30 text-error text-xs font-bold">
          {fetchError}
        </div>
      )}

      <AnalyticsKpiCards
        totalViews={totalViews}
        totalClicks={totalClicks}
        ctr={ctr}
        topLinkTitle={topLinks[0]?.title || t("analytics.noActiveLinks")}
        viewsGrowthPct={analytics?.viewsGrowthPct}
        clicksGrowthPct={analytics?.clicksGrowthPct}
        topLinkSharePct={analytics?.topLinkSharePct}
      />

      <RevenueFunnelCard funnel={analytics?.revenueFunnel} />

      {isEmpty && (
        <div className="p-8 rounded-2xl bg-surface-container-low border border-outline-variant/30 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-primary-container/20 text-primary mx-auto flex items-center justify-center">
            <BarChart3 className="w-6 h-6" />
          </div>
          <h3 className="font-bold text-on-surface text-base">{t("analytics.emptyTitle")}</h3>
          <p className="text-xs text-on-surface-variant max-w-md mx-auto">
            {t("analytics.emptyDesc")}
          </p>
        </div>
      )}

      <AnalyticsChart
        viewsSeries={viewsSeries}
        clicksSeries={clicksSeries}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7">
          <TopLinksTable topLinks={topLinks} />
        </div>

        <div className="lg:col-span-5 space-y-6">
          <TrafficSourcesTable sources={analytics?.trafficSources || []} />
          <UtmClicksCard items={analytics?.utmClicks || []} />
          <DevicesAndGeoBreakdown
            countries={analytics?.countries || []}
            devices={analytics?.devices || []}
          />
        </div>
      </div>
    </div>
  );
}
