"use client";

import React from "react";
import type { NfcCarrierProductConfig } from "@/shared/types/nfc-product-config.types";

interface AdminNfcCarrierShippingCardProps {
  carrier: NfcCarrierProductConfig;
  referenceCurrency: string;
  enabledCarriers: number;
  onPatch: (code: NfcCarrierProductConfig["code"], patch: Partial<NfcCarrierProductConfig>) => void;
  t: (key: string) => string;
}

export function AdminNfcCarrierShippingCard({
  carrier: car,
  referenceCurrency,
  enabledCarriers,
  onPatch,
  t,
}: AdminNfcCarrierShippingCardProps) {
  return (
    <div
      className={`p-3 rounded-xl border space-y-2.5 ${
        car.isEnabled
          ? "bg-surface-container border-outline-variant/25"
          : "bg-surface-container/40 border-outline-variant/15 opacity-75"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-mono font-bold text-primary">{car.code}</span>
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-[11px] text-on-surface-variant flex items-center gap-1">
            <span>{t("admin.nfcProduct.carrierCost")} ({referenceCurrency})</span>
            <input
              type="number"
              min={0}
              max={10000}
              step="0.01"
              value={car.cost}
              onChange={(e) => onPatch(car.code, { cost: Number(e.target.value) || 0 })}
              className="w-20 px-2 py-1 rounded-lg bg-surface-container-high border border-outline-variant/30 text-xs font-mono text-on-surface"
            />
          </label>
          <button
            type="button"
            onClick={() => onPatch(car.code, { isEnabled: !car.isEnabled })}
            disabled={car.isEnabled && enabledCarriers <= 1}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer disabled:opacity-40 ${
              car.isEnabled ? "bg-emerald-500/15 text-emerald-400" : "bg-error/15 text-error"
            }`}
          >
            {car.isEnabled ? t("admin.nfcProduct.enabled") : t("admin.nfcProduct.disabled")}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <input
          value={car.nameAr}
          onChange={(e) => onPatch(car.code, { nameAr: e.target.value })}
          placeholder="Name AR"
          className="px-2 py-1 rounded-lg bg-surface-container-high border border-outline-variant/25 text-[11px] text-on-surface"
        />
        <input
          value={car.nameEn}
          onChange={(e) => onPatch(car.code, { nameEn: e.target.value })}
          placeholder="Name EN"
          className="px-2 py-1 rounded-lg bg-surface-container-high border border-outline-variant/25 text-[11px] text-on-surface"
        />
        <input
          value={car.nameFr}
          onChange={(e) => onPatch(car.code, { nameFr: e.target.value })}
          placeholder="Name FR"
          className="px-2 py-1 rounded-lg bg-surface-container-high border border-outline-variant/25 text-[11px] text-on-surface"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
        <input
          value={car.estimatedDaysAr}
          onChange={(e) => onPatch(car.code, { estimatedDaysAr: e.target.value })}
          placeholder={t("admin.nfcProduct.daysAr")}
          className="px-2 py-1 rounded-lg bg-surface-container-high border border-outline-variant/25 text-[11px] text-on-surface"
        />
        <input
          value={car.estimatedDaysEn}
          onChange={(e) => onPatch(car.code, { estimatedDaysEn: e.target.value })}
          placeholder={t("admin.nfcProduct.daysEn")}
          className="px-2 py-1 rounded-lg bg-surface-container-high border border-outline-variant/25 text-[11px] text-on-surface"
        />
        <input
          value={car.estimatedDaysFr}
          onChange={(e) => onPatch(car.code, { estimatedDaysFr: e.target.value })}
          placeholder={t("admin.nfcProduct.daysFr")}
          className="px-2 py-1 rounded-lg bg-surface-container-high border border-outline-variant/25 text-[11px] text-on-surface"
        />
        <input
          value={car.trackingBaseUrl}
          onChange={(e) => onPatch(car.code, { trackingBaseUrl: e.target.value })}
          placeholder={t("admin.nfcProduct.trackingBaseUrl")}
          dir="ltr"
          className="px-2 py-1 rounded-lg bg-surface-container-high border border-outline-variant/25 text-[11px] text-on-surface"
        />
      </div>
    </div>
  );
}
