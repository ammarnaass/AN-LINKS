"use client";

import React from "react";
import { CheckCircle2, Coins, Layers } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import type { AdminBookingsStats } from "../../types/admin-ops.types";

export function AdminBookingsStatsGrid({
  stats,
  intlLocale,
}: {
  stats: AdminBookingsStats;
  intlLocale: string;
}) {
  const { t } = useTranslation();
  const curr = stats.reportingCurrency || "SAR";

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="p-4 rounded-2xl border border-outline-variant/30 bg-surface-container/40">
        <div className="flex items-center justify-between text-xs text-on-surface-variant mb-1">
          <span>{t("admin.bookings.gmvTitle")}</span>
          <Coins className="w-4 h-4 text-amber-500" />
        </div>
        <div className="text-xl font-black text-on-surface"><bdi>{stats.totalGmvSar.toLocaleString(intlLocale)} {curr}</bdi></div>
      </div>
      <div className="p-4 rounded-2xl border border-outline-variant/30 bg-surface-container/40">
        <div className="flex items-center justify-between text-xs text-on-surface-variant mb-1">
          <span>{t("admin.bookings.commissionTitle")}</span>
          <Coins className="w-4 h-4 text-primary" />
        </div>
        <div className="text-xl font-black text-primary"><bdi>{stats.totalCommissionSar.toLocaleString(intlLocale)} {curr}</bdi></div>
      </div>
      <div className="p-4 rounded-2xl border border-outline-variant/30 bg-surface-container/40">
        <div className="flex items-center justify-between text-xs text-on-surface-variant mb-1">
          <span>{t("admin.bookings.activeSessionsTitle")}</span>
          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
        </div>
        <div className="text-xl font-black text-on-surface">
          {stats.confirmedOrCompleted} {t("admin.bookings.completedSuffix").replace("{count}", String(stats.completedCount))}
        </div>
      </div>
      <div className="p-4 rounded-2xl border border-outline-variant/30 bg-surface-container/40">
        <div className="flex items-center justify-between text-xs text-on-surface-variant mb-1">
          <span>{t("admin.bookings.activeServicesTitle")}</span>
          <Layers className="w-4 h-4 text-sky-400" />
        </div>
        <div className="text-xl font-black text-on-surface">{stats.totalServices}</div>
      </div>
    </div>
  );
}
