"use client";

import React from "react";
import { AdminPlanQuotaConfig } from "../../../../types/admin.types";
import { useTranslation } from "@/shared/i18n";
import { Link as LinkIcon, Percent, Share2 } from "lucide-react";

export interface PlanQuotasNumericLimitsProps {
  quotas: AdminPlanQuotaConfig;
  onChange: (updates: Partial<AdminPlanQuotaConfig>) => void;
}

export function PlanQuotasNumericLimits({
  quotas,
  onChange,
}: PlanQuotasNumericLimitsProps) {
  const { t, locale } = useTranslation();

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <div className="p-4 rounded-xl bg-surface-container border border-outline-variant/20 space-y-2">
        <label className="text-xs font-bold text-on-surface flex items-center gap-2">
          <LinkIcon className="w-4 h-4 text-primary" />
          <span>{t("admin.financials.quotas.maxLinksLabel")}</span>
        </label>
        <input
          type="number"
          value={quotas.maxLinks}
          onChange={(e) => onChange({ maxLinks: Number(e.target.value) })}
          className="w-full px-3.5 py-2.5 rounded-xl border border-outline-variant/40 bg-surface text-on-surface text-sm font-mono outline-none focus:ring-1 focus:ring-primary"
        />
        <span className="block text-[11px] text-on-surface-variant">
          {t("admin.financials.quotas.maxLinksHint")}
        </span>
      </div>

      <div className="p-4 rounded-xl bg-surface-container border border-outline-variant/20 space-y-2">
        <label className="text-xs font-bold text-on-surface flex items-center gap-2">
          <Share2 className="w-4 h-4 text-emerald-400" />
          <span>{locale === "ar" ? "الحد الأقصى للشبكات الاجتماعية" : "Max Social Profiles"}</span>
        </label>
        <input
          type="number"
          value={quotas.maxSocials ?? 4}
          onChange={(e) => onChange({ maxSocials: Number(e.target.value) })}
          className="w-full px-3.5 py-2.5 rounded-xl border border-outline-variant/40 bg-surface text-on-surface text-sm font-mono outline-none focus:ring-1 focus:ring-primary"
        />
        <span className="block text-[11px] text-on-surface-variant">
          {locale === "ar" ? "أدخل 9999 لعدد غير محدود من الأيقونات" : "Enter 9999 for unlimited social icons"}
        </span>
      </div>

      <div className="p-4 rounded-xl bg-surface-container border border-outline-variant/20 space-y-2">
        <label className="text-xs font-bold text-on-surface flex items-center gap-2">
          <Percent className="w-4 h-4 text-amber-400" />
          <span>{t("admin.financials.quotas.commissionLabel")}</span>
        </label>
        <input
          type="number"
          step="0.1"
          value={quotas.storeCommissionRate}
          onChange={(e) => onChange({ storeCommissionRate: Number(e.target.value) })}
          className="w-full px-3.5 py-2.5 rounded-xl border border-outline-variant/40 bg-surface text-on-surface text-sm font-mono outline-none focus:ring-1 focus:ring-primary"
        />
        <span className="block text-[11px] text-on-surface-variant">
          {t("admin.financials.quotas.commissionHint")}
        </span>
      </div>
    </div>
  );
}
