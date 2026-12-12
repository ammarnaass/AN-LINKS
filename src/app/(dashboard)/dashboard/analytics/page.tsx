"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  AnalyticsDashboardView,
  fetchAnalyticsDashboard,
  type UserAnalyticsSummary,
} from "@/features/analytics";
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

  const handleExportCsv = () => {
    window.open(`/api/analytics/export?range=${range}&lang=${encodeURIComponent(locale)}`, "_blank");
  };

  return (
    <AnalyticsDashboardView
      analytics={analytics}
      isLoading={isLoading}
      fetchError={fetchError}
      range={range}
      onRangeChange={setRange}
      onExportCsv={handleExportCsv}
    />
  );
}
