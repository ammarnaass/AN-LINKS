"use client";

import React from "react";
import { Package, Sparkles, Tag } from "lucide-react";
import { useTranslation } from "@/shared/i18n";

export function SubscriptionsStatsGrid({
  totalPlans,
  activePlans,
  activeCoupons,
}: {
  totalPlans: number;
  activePlans: number;
  activeCoupons: number;
}) {
  const { t } = useTranslation();

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30 flex items-center justify-between">
        <div>
          <span className="text-xs text-on-surface-variant font-medium">{t("admin.financials.subs.totalPlans")}</span>
          <p className="text-xl font-bold font-mono text-on-surface mt-1">{totalPlans}</p>
        </div>
        <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
          <Package className="w-5 h-5" />
        </div>
      </div>
      <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30 flex items-center justify-between">
        <div>
          <span className="text-xs text-on-surface-variant font-medium">{t("admin.financials.subs.activePlans")}</span>
          <p className="text-xl font-bold font-mono text-emerald-400 mt-1">{activePlans}</p>
        </div>
        <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
          <Sparkles className="w-5 h-5" />
        </div>
      </div>
      <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30 flex items-center justify-between">
        <div>
          <span className="text-xs text-on-surface-variant font-medium">{t("admin.financials.subs.activeCoupons")}</span>
          <p className="text-xl font-bold font-mono text-secondary mt-1">{activeCoupons}</p>
        </div>
        <div className="w-10 h-10 rounded-xl bg-secondary/10 text-secondary flex items-center justify-center">
          <Tag className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}
