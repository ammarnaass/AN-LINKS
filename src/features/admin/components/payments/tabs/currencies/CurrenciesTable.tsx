"use client";

import React from "react";
import { AdminCurrencyItem, UpdateCurrencyInput } from "../../../../types/admin.types";
import { AppCard, AppBadge } from "@/shared/ui";
import { useTranslation } from "@/shared/i18n";
import { Edit2, Star } from "lucide-react";

interface CurrenciesTableProps {
  currencies: AdminCurrencyItem[];
  isSaving: boolean;
  onSaveCurrency: (code: string, input: UpdateCurrencyInput) => Promise<boolean>;
  onEditRate: (currency: AdminCurrencyItem) => void;
}

export function CurrenciesTable({
  currencies,
  isSaving,
  onSaveCurrency,
  onEditRate,
}: CurrenciesTableProps) {
  const { t } = useTranslation();

  return (
    <AppCard className="p-0 bg-surface-container-low border-outline-variant/30 overflow-hidden shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-start text-xs">
          <thead className="bg-surface-container text-on-surface-variant border-b border-outline-variant/20">
            <tr>
              <th className="py-3 px-4 font-bold">{t("admin.financials.currencies.colCode")}</th>
              <th className="py-3 px-4 font-bold">{t("admin.financials.currencies.colName")}</th>
              <th className="py-3 px-4 font-bold">{t("admin.financials.currencies.colSymbol")}</th>
              <th className="py-3 px-4 font-bold">{t("admin.financials.currencies.colRate")}</th>
              <th className="py-3 px-4 font-bold">{t("admin.financials.currencies.colCountries")}</th>
              <th className="py-3 px-4 font-bold">{t("admin.financials.currencies.colStatus")}</th>
              <th className="py-3 px-4 font-bold text-center">{t("admin.financials.currencies.colActions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/10">
            {currencies.map((c) => (
              <tr key={c.code} className="hover:bg-surface-container/50 transition-colors">
                <td className="py-3.5 px-4">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-sm text-on-surface">{c.code}</span>
                    {c.isBaseCurrency && (
                      <AppBadge variant="live" size="sm">{t("admin.financials.currencies.baseBadge")}</AppBadge>
                    )}
                  </div>
                </td>
                <td className="py-3.5 px-4 font-medium text-on-surface">{c.nameAr}</td>
                <td className="py-3.5 px-4">
                  <span className="px-2 py-0.5 rounded-md bg-surface-container font-mono text-on-surface border border-outline-variant/30">
                    {c.symbol}
                  </span>
                </td>
                <td className="py-3.5 px-4 font-mono font-bold text-primary">
                  {c.exchangeRateToUSD} {c.code}
                </td>
                <td className="py-3.5 px-4">
                  <div className="flex items-center gap-1 flex-wrap max-w-xs">
                    {c.autoDetectCountries && c.autoDetectCountries.length > 0 ? (
                      c.autoDetectCountries.map((country) => (
                        <span key={country} className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-surface-container text-on-surface-variant border border-outline-variant/20">
                          {country}
                        </span>
                      ))
                    ) : (
                      <span className="text-outline text-[11px]">—</span>
                    )}
                  </div>
                </td>
                <td className="py-3.5 px-4">
                  <AppBadge variant={c.isActive ? "success" : "neutral"} size="sm" dot={c.isActive}>
                    {c.isActive ? t("admin.financials.currencies.active") : t("admin.financials.currencies.disabled")}
                  </AppBadge>
                </td>
                <td className="py-3.5 px-4 text-center">
                  <div className="flex items-center justify-center gap-1.5 flex-wrap">
                    {!c.isBaseCurrency && (
                      <button
                        type="button"
                        onClick={() => onSaveCurrency(c.code, { code: c.code, isBaseCurrency: true })}
                        disabled={isSaving}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold bg-surface-container hover:bg-surface-container-high text-on-surface border border-outline-variant/30 transition-all cursor-pointer disabled:opacity-50"
                        title={t("admin.financials.currencies.setBaseTitle")}
                      >
                        <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                        <span>{t("admin.financials.currencies.setBaseBtn")}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onEditRate(c)}
                      title={t("admin.financials.currencies.editRateTitle")}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold text-primary hover:bg-primary/10 transition-colors cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>{t("admin.financials.currencies.editBtn")}</span>
                    </button>
                  </div>
                </td>
              </tr>
            ))}

            {currencies.length === 0 && (
              <tr>
                <td colSpan={7} className="py-8 text-center text-on-surface-variant text-xs">
                  {t("admin.financials.currencies.empty")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </AppCard>
  );
}
