"use client";

import React from "react";
import type { NfcCountryProductConfig } from "@/shared/types/nfc-product-config.types";

interface AdminNfcCountryShippingCardProps {
  country: NfcCountryProductConfig;
  enabledCountries: number;
  onPatch: (code: string, patch: Partial<NfcCountryProductConfig>) => void;
  t: (key: string) => string;
}

export function AdminNfcCountryShippingCard({
  country: ct,
  enabledCountries,
  onPatch,
  t,
}: AdminNfcCountryShippingCardProps) {
  return (
    <div
      className={`p-3 rounded-xl border space-y-2 ${
        ct.isEnabled
          ? "bg-surface-container border-outline-variant/25"
          : "bg-surface-container/40 border-outline-variant/15 opacity-75"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-mono font-bold text-on-surface">{ct.code}</span>
        <div className="flex items-center gap-2">
          <label className="text-[11px] text-on-surface-variant flex items-center gap-1">
            <span>{t("admin.nfcProduct.shippingMultiplier")}</span>
            <input
              type="number"
              min={0}
              max={20}
              step="0.05"
              value={ct.shippingMultiplier}
              onChange={(e) => onPatch(ct.code, { shippingMultiplier: Number(e.target.value) || 0 })}
              className="w-18 px-2 py-1 rounded-lg bg-surface-container-high border border-outline-variant/30 text-xs font-mono text-on-surface"
            />
          </label>
          <button
            type="button"
            onClick={() => onPatch(ct.code, { isEnabled: !ct.isEnabled })}
            disabled={ct.isEnabled && enabledCountries <= 1}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer disabled:opacity-40 ${
              ct.isEnabled ? "bg-emerald-500/15 text-emerald-400" : "bg-error/15 text-error"
            }`}
          >
            {ct.isEnabled ? t("admin.nfcProduct.enabled") : t("admin.nfcProduct.disabled")}
          </button>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <input
          value={ct.labelAr}
          onChange={(e) => onPatch(ct.code, { labelAr: e.target.value })}
          placeholder="AR"
          className="px-2 py-1 rounded-lg bg-surface-container-high border border-outline-variant/25 text-[11px] text-on-surface"
        />
        <input
          value={ct.labelEn}
          onChange={(e) => onPatch(ct.code, { labelEn: e.target.value })}
          placeholder="EN"
          className="px-2 py-1 rounded-lg bg-surface-container-high border border-outline-variant/25 text-[11px] text-on-surface"
        />
        <input
          value={ct.labelFr}
          onChange={(e) => onPatch(ct.code, { labelFr: e.target.value })}
          placeholder="FR"
          className="px-2 py-1 rounded-lg bg-surface-container-high border border-outline-variant/25 text-[11px] text-on-surface"
        />
      </div>
    </div>
  );
}
