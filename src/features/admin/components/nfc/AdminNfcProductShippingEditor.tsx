"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import type {
  NfcCarrierProductConfig,
  NfcCountryProductConfig,
  NfcProductConfig,
} from "@/shared/types/nfc-product-config.types";
import { AdminNfcCarrierShippingCard } from "./AdminNfcCarrierShippingCard";
import { AdminNfcCountryShippingCard } from "./AdminNfcCountryShippingCard";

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
            <AdminNfcCarrierShippingCard
              key={car.code}
              carrier={car}
              referenceCurrency={config.referenceCurrency}
              enabledCarriers={enabledCarriers}
              onPatch={patchCarrier}
              t={t}
            />
          ))}
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-3">
        <h4 className="text-xs font-bold text-on-surface">{t("admin.nfcProduct.countriesTitle")}</h4>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {config.countries.map((ct) => (
            <AdminNfcCountryShippingCard
              key={ct.code}
              country={ct}
              enabledCountries={enabledCountries}
              onPatch={patchCountry}
              t={t}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
