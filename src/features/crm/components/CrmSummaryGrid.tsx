"use client";

import React from "react";
import { Users, Sparkles, Tag, DollarSign } from "lucide-react";
import { toIntlLocale, useTranslation } from "@/shared/i18n";
import { useUserCurrency } from "@/shared/currency/UserCurrencyProvider";
import type { CrmSummaryStats } from "../types/crm.types";

export function CrmSummaryGrid({ summary }: { summary: CrmSummaryStats }) {
  const { t, locale } = useTranslation();
  const { baseCurrency, formatPrice } = useUserCurrency();
  const intlLocale = toIntlLocale(locale);
  const sourceCurrency = summary.baseCurrency || baseCurrency.code;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="rounded-2xl bg-surface-container-low border border-outline-variant/30 p-5">
        <div className="flex items-center justify-between text-xs text-on-surface-variant">
          <span>{t("crm.totalAudience")}</span>
          <Users className="w-4 h-4 text-primary" />
        </div>
        <p className="text-2xl font-bold text-on-surface mt-2">{summary.totalCustomers.toLocaleString(intlLocale)}</p>
      </div>

      <div className="rounded-2xl bg-surface-container-low border border-outline-variant/30 p-5">
        <div className="flex items-center justify-between text-xs text-on-surface-variant">
          <span>{t("crm.lifetimeValue")}</span>
          <DollarSign className="w-4 h-4 text-emerald-400" />
        </div>
        <p className="text-2xl font-bold text-emerald-400 mt-2">
          {formatPrice(summary.totalLtv, sourceCurrency)}
        </p>
      </div>

      <div className="rounded-2xl bg-surface-container-low border border-outline-variant/30 p-5">
        <div className="flex items-center justify-between text-xs text-on-surface-variant">
          <span>{t("crm.vipCustomers")}</span>
          <Sparkles className="w-4 h-4 text-amber-400" />
        </div>
        <p className="text-2xl font-bold text-on-surface mt-2">{summary.vipCount.toLocaleString(intlLocale)}</p>
      </div>

      <div className="rounded-2xl bg-surface-container-low border border-outline-variant/30 p-5">
        <div className="flex items-center justify-between text-xs text-on-surface-variant">
          <span>{t("crm.repeatBuyers")}</span>
          <Tag className="w-4 h-4 text-primary" />
        </div>
        <p className="text-2xl font-bold text-on-surface mt-2">{summary.repeatBuyers.toLocaleString(intlLocale)}</p>
      </div>
    </div>
  );
}
