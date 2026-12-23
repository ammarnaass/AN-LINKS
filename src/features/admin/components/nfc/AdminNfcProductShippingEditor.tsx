"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import type {
  NfcCarrierProductConfig,
  NfcCountryProductConfig,
  NfcProductConfig,
} from "@/shared/types/nfc-product-config.types";

interface AdminNfcProductShippingEditorProps {
  config: NfcProductConfig;
  onChange: (next: NfcProductConfig) => void;
}

export function AdminNfcProductShippingEditor({
  config,
  onChange,
}: AdminNfcProductShippingEditorProps) {
  const { t } = useTranslation();

  const enabledCarriers = config.carriers.filter((c) => c.isEnabled).length;
  const patchCarrier = (code: NfcCarrierProductConfig["code"], patch: Partial<NfcCarrierProductConfig>) => {
    if (patch.isEnabled === false && enabledCarriers <= 1) return;
    onChange({
      ...config,
      carriers: config.carriers.map((c) => (c.code === code ? { ...c, ...patch } : c)),
    });
  };

  const enabledCountries = config.countries.filter((c) => c.isEnabled).length;
  const patchCountry = (code: string, patch: Partial<NfcCountryProductConfig>) => {
    if (patch.isEnabled === false && enabledCountries <= 1) return;
    onChange({
      ...config,
      countries: config.countries.map((c) => (c.code === code ? { ...c, ...patch } : c)),
    });
  };

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-3">
        <h4 className="text-xs font-bold text-on-surface">{t("admin.nfcProduct.carriersTitle")}</h4>
        <div className="space-y-3">
          {config.carriers.map((car) => (
            <div
              key={car.code}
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
                    <span>{t("admin.nfcProduct.carrierCost")} ({config.referenceCurrency})</span>
                    <input
                      type="number"
                      min={0}
                      max={10000}
                      step="0.01"
                      value={car.cost}
                      onChange={(e) => patchCarrier(car.code, { cost: Number(e.target.value) || 0 })}
                      className="w-20 px-2 py-1 rounded-lg bg-surface-container-high border border-outline-variant/30 text-xs font-mono text-on-surface"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => patchCarrier(car.code, { isEnabled: !car.isEnabled })}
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
                  onChange={(e) => patchCarrier(car.code, { nameAr: e.target.value })}
                  placeholder="Name AR"
                  className="px-2 py-1 rounded-lg bg-surface-container-high border border-outline-variant/25 text-[11px] text-on-surface"
                />
                <input
                  value={car.nameEn}
                  onChange={(e) => patchCarrier(car.code, { nameEn: e.target.value })}
                  placeholder="Name EN"
                  className="px-2 py-1 rounded-lg bg-surface-container-high border border-outline-variant/25 text-[11px] text-on-surface"
                />
                <input
                  value={car.nameFr}
                  onChange={(e) => patchCarrier(car.code, { nameFr: e.target.value })}
                  placeholder="Name FR"
                  className="px-2 py-1 rounded-lg bg-surface-container-high border border-outline-variant/25 text-[11px] text-on-surface"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <input
                  value={car.estimatedDaysAr}
                  onChange={(e) => patchCarrier(car.code, { estimatedDaysAr: e.target.value })}
                  placeholder={t("admin.nfcProduct.daysAr")}
                  className="px-2 py-1 rounded-lg bg-surface-container-high border border-outline-variant/25 text-[11px] text-on-surface"
                />
                <input
                  value={car.estimatedDaysEn}
                  onChange={(e) => patchCarrier(car.code, { estimatedDaysEn: e.target.value })}
                  placeholder={t("admin.nfcProduct.daysEn")}
                  className="px-2 py-1 rounded-lg bg-surface-container-high border border-outline-variant/25 text-[11px] text-on-surface"
                />
                <input
                  value={car.estimatedDaysFr}
                  onChange={(e) => patchCarrier(car.code, { estimatedDaysFr: e.target.value })}
                  placeholder={t("admin.nfcProduct.daysFr")}
                  className="px-2 py-1 rounded-lg bg-surface-container-high border border-outline-variant/25 text-[11px] text-on-surface"
                />
                <input
                  value={car.trackingBaseUrl}
                  onChange={(e) => patchCarrier(car.code, { trackingBaseUrl: e.target.value })}
                  placeholder={t("admin.nfcProduct.trackingBaseUrl")}
                  dir="ltr"
                  className="px-2 py-1 rounded-lg bg-surface-container-high border border-outline-variant/25 text-[11px] text-on-surface"
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-3">
        <h4 className="text-xs font-bold text-on-surface">{t("admin.nfcProduct.countriesTitle")}</h4>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {config.countries.map((ct) => (
            <div
              key={ct.code}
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
                      onChange={(e) => patchCountry(ct.code, { shippingMultiplier: Number(e.target.value) || 0 })}
                      className="w-18 px-2 py-1 rounded-lg bg-surface-container-high border border-outline-variant/30 text-xs font-mono text-on-surface"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => patchCountry(ct.code, { isEnabled: !ct.isEnabled })}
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
                  onChange={(e) => patchCountry(ct.code, { labelAr: e.target.value })}
                  placeholder="AR"
                  className="px-2 py-1 rounded-lg bg-surface-container-high border border-outline-variant/25 text-[11px] text-on-surface"
                />
                <input
                  value={ct.labelEn}
                  onChange={(e) => patchCountry(ct.code, { labelEn: e.target.value })}
                  placeholder="EN"
                  className="px-2 py-1 rounded-lg bg-surface-container-high border border-outline-variant/25 text-[11px] text-on-surface"
                />
                <input
                  value={ct.labelFr}
                  onChange={(e) => patchCountry(ct.code, { labelFr: e.target.value })}
                  placeholder="FR"
                  className="px-2 py-1 rounded-lg bg-surface-container-high border border-outline-variant/25 text-[11px] text-on-surface"
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
