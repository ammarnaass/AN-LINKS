"use client";

import React from "react";
import { Loader2, RotateCcw, Save, SlidersHorizontal } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { useAdminNfcProductSettings } from "../../hooks/useAdminNfcProductSettings";
import { AdminNfcProductMaterialsEditor } from "./AdminNfcProductMaterialsEditor";
import { AdminNfcProductPricingEditor } from "./AdminNfcProductPricingEditor";
import { AdminNfcProductShippingEditor } from "./AdminNfcProductShippingEditor";

export function AdminNfcProductSettingsPanel() {
  const { t } = useTranslation();
  const {
    draft,
    setDraft,
    configVersion,
    activeCurrencies,
    loading,
    saving,
    error,
    savedMsg,
    handleSave,
    resetToDefaults,
  } = useAdminNfcProductSettings(t);

  if (loading) {
    return (
      <div className="py-12 flex items-center justify-center gap-2 text-xs text-on-surface-variant">
        <Loader2 className="w-4 h-4 animate-spin text-primary" />
        <span>{t("admin.nfcProduct.loading")}</span>
      </div>
    );
  }

  const currencyList = Array.from(new Set([draft.referenceCurrency, ...activeCurrencies]));

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/25 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <SlidersHorizontal className="w-5 h-5 text-primary shrink-0 mt-0.5" />
          <div>
            <h4 className="text-sm font-bold text-on-surface">{t("admin.nfcProduct.title")}</h4>
            <p className="text-xs text-on-surface-variant">{t("admin.nfcProduct.subtitle")}</p>
            {configVersion && (
              <span className="inline-block mt-1 text-[10px] font-mono text-on-surface-variant">
                {t("admin.nfcProduct.versionLabel")} {configVersion}
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setDraft((p) => ({ ...p, isOrderingEnabled: !p.isOrderingEnabled }))}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
              draft.isOrderingEnabled
                ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-400"
                : "bg-error/15 border-error/30 text-error"
            }`}
          >
            {draft.isOrderingEnabled ? t("admin.nfcProduct.orderingActive") : t("admin.nfcProduct.orderingPaused")}
          </button>
          <button
            type="button"
            onClick={resetToDefaults}
            className="px-3 py-1.5 rounded-xl bg-surface-container border border-outline-variant/30 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t("admin.nfcProduct.resetBtn")}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="px-4 py-1.5 rounded-xl bg-primary text-on-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>{saving ? t("admin.nfcProduct.saving") : t("admin.nfcProduct.saveBtn")}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-error/10 border border-error/30 text-error text-xs font-semibold">{error}</div>
      )}
      {savedMsg && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold">{savedMsg}</div>
      )}

      <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-3">
        <h4 className="text-xs font-bold text-on-surface">{t("admin.nfcProduct.generalTitle")}</h4>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {(["Ar", "En", "Fr"] as const).map((lang) => (
            <label key={lang} className="space-y-1 text-[11px] font-semibold text-on-surface-variant">
              <span>{t(`admin.nfcProduct.title${lang}`)}</span>
              <input
                value={draft[`title${lang}`]}
                onChange={(e) => setDraft({ ...draft, [`title${lang}`]: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-surface-container-high border border-outline-variant/30 text-xs text-on-surface"
              />
            </label>
          ))}
          {(["Ar", "En", "Fr"] as const).map((lang) => (
            <label key={lang} className="space-y-1 text-[11px] font-semibold text-on-surface-variant">
              <span>{t(`admin.nfcProduct.subtitle${lang}`)}</span>
              <input
                value={draft[`subtitle${lang}`]}
                onChange={(e) => setDraft({ ...draft, [`subtitle${lang}`]: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-surface-container-high border border-outline-variant/30 text-xs text-on-surface"
              />
            </label>
          ))}
        </div>
      </div>

      <AdminNfcProductPricingEditor
        config={draft}
        currencyList={currencyList}
        onChange={setDraft}
      />

      <AdminNfcProductMaterialsEditor config={draft} onChange={setDraft} />
      <AdminNfcProductShippingEditor config={draft} onChange={setDraft} />
    </div>
  );
}
