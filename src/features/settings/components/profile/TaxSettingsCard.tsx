"use client";

import React from "react";
import { Receipt, CheckCircle2, Loader2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { useTaxSettings } from "../../hooks/useTaxSettings";

export function TaxSettingsCard() {
  const { t, direction } = useTranslation();
  const { vatNumber, setVatNumber, loading, saving, msg, err, handleSave } = useTaxSettings();

  return (
    <div className="rounded-3xl bg-surface-container-low border border-white/10 p-6 space-y-4 text-start" dir={direction}>
      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
          <Receipt className="w-4 h-4" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-on-surface">{t("settings.taxTitle")}</h3>
          <p className="text-xs text-on-surface-variant">{t("settings.taxSubtitle")}</p>
        </div>
      </div>

      {loading ? (
        <Loader2 className="w-4 h-4 animate-spin text-on-surface-variant" />
      ) : (
        <form onSubmit={handleSave} className="flex flex-col sm:flex-row gap-2.5 text-xs">
          <input
            type="text"
            dir="ltr"
            maxLength={15}
            value={vatNumber}
            onChange={(e) => setVatNumber(e.target.value)}
            placeholder={t("settings.taxPlaceholder")}
            className="flex-1 px-3 py-2 rounded-xl bg-surface-container-lowest/80 border border-white/10 text-on-surface font-mono"
          />
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-primary text-on-primary font-bold cursor-pointer"
          >
            {saving ? t("common.saving") : t("settings.taxSaveBtn")}
          </button>
        </form>
      )}
      {err && <p className="text-xs text-error font-medium">{err}</p>}
      {msg && (
        <p className="text-xs text-emerald-400 font-medium flex items-center gap-1">
          <CheckCircle2 className="w-3.5 h-3.5" /> {msg}
        </p>
      )}
    </div>
  );
}
