"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import { Users } from "lucide-react";
import { AnalyticsKpiCard } from "./AnalyticsKpiCard";

export interface AnalyticsTotalUsersCardProps {
  totalUsers: number;
  activeUsers: number;
}

export function AnalyticsTotalUsersCard({
  totalUsers,
  activeUsers,
}: AnalyticsTotalUsersCardProps) {
  const { t } = useTranslation();
  return (
    <AnalyticsKpiCard
      className="p-5 border-outline-variant/30 bg-surface-container-low"
      title={t("admin.analytics.totalUsers")}
      icon={<Users className="w-4 h-4" />}
      iconToneClassName="bg-secondary/10 text-secondary"
    >
      <div className="text-2xl font-black text-on-surface">{totalUsers}</div>
      <p className="mt-2 text-[11px] text-on-surface-variant">
        {t("admin.analytics.activeAccountsCount").replace("{count}", String(activeUsers))}
      </p>
    </AnalyticsKpiCard>
  );
}
