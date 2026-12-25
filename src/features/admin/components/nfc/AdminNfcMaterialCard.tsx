"use client";

import React from "react";
import type { NfcMaterialProductConfig } from "@/shared/types/nfc-product-config.types";

interface AdminNfcMaterialCardProps {
  mat: NfcMaterialProductConfig;
  referenceCurrency: string;
  enabledMatCount: number;
  patchMaterial: (key: NfcMaterialProductConfig["key"], patch: Partial<NfcMaterialProductConfig>) => void;
  t: (key: string) => string;
}

export function AdminNfcMaterialCard({
  mat,
  referenceCurrency,
  enabledMatCount,
  patchMaterial,
  t,
}: AdminNfcMaterialCardProps) {
  return (
    <div
      className={`p-3 rounded-xl border space-y-2.5 ${
        mat.isEnabled
          ? "bg-surface-container border-outline-variant/25"
          : "bg-surface-container/40 border-outline-variant/15 opacity-75"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-mono font-bold text-on-surface">{mat.key}</span>
        <div className="flex items-center gap-2">
          <label className="text-[11px] text-on-surface-variant flex items-center gap-1">
            <span>{t("admin.nfcProduct.surcharge")} ({referenceCurrency})</span>
            <input
              type="number"
              min={0}
              max={50000}
              step="0.01"
              value={mat.surcharge}
              onChange={(e) => patchMaterial(mat.key, { surcharge: Number(e.target.value) || 0 })}
              className="w-20 px-2 py-1 rounded-lg bg-surface-container-high border border-outline-variant/30 text-xs font-mono text-on-surface"
            />
          </label>
          <button
            type="button"
            onClick={() => patchMaterial(mat.key, { isEnabled: !mat.isEnabled })}
            disabled={mat.isEnabled && enabledMatCount <= 1}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer disabled:opacity-40 ${
              mat.isEnabled ? "bg-emerald-500/15 text-emerald-400" : "bg-error/15 text-error"
            }`}
          >
            {mat.isEnabled ? t("admin.nfcProduct.enabled") : t("admin.nfcProduct.disabled")}
          </button>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <input
          value={mat.labelAr}
          onChange={(e) => patchMaterial(mat.key, { labelAr: e.target.value })}
          placeholder="AR"
          className="px-2 py-1 rounded-lg bg-surface-container-high border border-outline-variant/25 text-[11px] text-on-surface"
        />
        <input
          value={mat.labelEn}
          onChange={(e) => patchMaterial(mat.key, { labelEn: e.target.value })}
          placeholder="EN"
          className="px-2 py-1 rounded-lg bg-surface-container-high border border-outline-variant/25 text-[11px] text-on-surface"
        />
        <input
          value={mat.labelFr}
          onChange={(e) => patchMaterial(mat.key, { labelFr: e.target.value })}
          placeholder="FR"
          className="px-2 py-1 rounded-lg bg-surface-container-high border border-outline-variant/25 text-[11px] text-on-surface"
        />
      </div>
    </div>
  );
}
