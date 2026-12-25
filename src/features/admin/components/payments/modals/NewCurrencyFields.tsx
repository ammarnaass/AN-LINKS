"use client";

import React from "react";
import type { NewCurrencyFormState } from "./new-currency.helper";

interface NewCurrencyFieldsProps {
  form: NewCurrencyFormState;
  onChange: (patch: Partial<NewCurrencyFormState>) => void;
  t: (key: string) => string;
}

export function NewCurrencyFields({ form, onChange, t }: NewCurrencyFieldsProps) {
  return (
    <>
      <div>
        <label className="font-bold text-on-surface block mb-1">{t("admin.financials.currencies.newIsoLabel")}</label>
        <input type="text" placeholder={t("admin.financials.currencies.newIsoPlaceholder")} value={form.code} onChange={(e) => onChange({ code: e.target.value.toUpperCase() })} dir="ltr" className="w-full px-3.5 py-2 rounded-xl border border-outline-variant/30 bg-surface font-mono text-sm focus:outline-none focus:border-primary uppercase" maxLength={5} required />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="font-bold text-on-surface block mb-1">{t("admin.financials.currencies.colName")}</label>
          <input type="text" placeholder="ريال قطري" value={form.nameAr} onChange={(e) => onChange({ nameAr: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-outline-variant/30 bg-surface text-xs focus:outline-none focus:border-primary" required />
        </div>
        <div>
          <label className="font-bold text-on-surface block mb-1">{t("admin.financials.plans.nameEnLabel")}</label>
          <input type="text" placeholder="Qatari Riyal" value={form.nameEn} onChange={(e) => onChange({ nameEn: e.target.value })} dir="ltr" className="w-full px-3.5 py-2 rounded-xl border border-outline-variant/30 bg-surface text-xs focus:outline-none focus:border-primary" />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className="font-bold text-on-surface block mb-1">{t("admin.financials.currencies.colSymbol")}</label>
          <input type="text" placeholder="ر.ق" value={form.symbol} onChange={(e) => onChange({ symbol: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-outline-variant/30 bg-surface font-mono text-xs focus:outline-none focus:border-primary" required />
        </div>
        <div>
          <label className="font-bold text-on-surface block mb-1">Symbol (EN)</label>
          <input type="text" placeholder="QAR" value={form.symbolEn} onChange={(e) => onChange({ symbolEn: e.target.value })} dir="ltr" className="w-full px-3.5 py-2 rounded-xl border border-outline-variant/30 bg-surface font-mono text-xs focus:outline-none focus:border-primary" />
        </div>
        <div>
          <label className="font-bold text-on-surface block mb-1">Decimals</label>
          <select value={form.decimals} onChange={(e) => onChange({ decimals: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-outline-variant/30 bg-surface font-mono text-xs focus:outline-none focus:border-primary">
            <option value={0}>0</option>
            <option value={2}>2</option>
            <option value={3}>3</option>
          </select>
        </div>
      </div>

      <div>
        <label className="font-bold text-on-surface block mb-1">{t("admin.financials.currencies.newRateLabel")}</label>
        <input type="number" step="0.0001" min="0.0001" placeholder="3.64" value={form.exchangeRateToUSD} onChange={(e) => onChange({ exchangeRateToUSD: parseFloat(e.target.value) || 0 })} className="w-full px-3.5 py-2 rounded-xl border border-outline-variant/30 bg-surface font-mono text-xs focus:outline-none focus:border-primary" required />
        <span className="text-[10px] text-on-surface-variant mt-1 block">{t("admin.financials.currencies.newRateHint")}</span>
      </div>

      <div>
        <label className="font-bold text-on-surface block mb-1">{t("admin.financials.currencies.countriesLabel")}</label>
        <input type="text" placeholder="QA, QA-DOH" value={form.autoDetectCountries} onChange={(e) => onChange({ autoDetectCountries: e.target.value.toUpperCase() })} dir="ltr" className="w-full px-3.5 py-2 rounded-xl border border-outline-variant/30 bg-surface font-mono text-xs focus:outline-none focus:border-primary uppercase" />
      </div>

      <div className="flex items-center gap-4 pt-1">
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={form.isActive} onChange={(e) => onChange({ isActive: e.target.checked })} className="w-4 h-4 rounded text-primary focus:ring-primary" />
          <span className="font-bold text-on-surface text-xs">{t("admin.financials.currencies.enablePayLabel")}</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={form.isBaseCurrency} onChange={(e) => onChange({ isBaseCurrency: e.target.checked })} className="w-4 h-4 rounded text-primary focus:ring-primary" />
          <span className="font-bold text-on-surface text-xs">{t("admin.financials.currencies.setBaseTitle")}</span>
        </label>
      </div>
    </>
  );
}
