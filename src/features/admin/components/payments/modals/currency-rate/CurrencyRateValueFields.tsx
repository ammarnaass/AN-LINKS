"use client";

import React from "react";
import { AppInput } from "@/shared/ui";
import { useTranslation } from "@/shared/i18n";

export interface CurrencyRateValueFieldsProps {
  exchangeRateToUSD: number;
  isUsdPivot: boolean;
  onExchangeRateChange: (value: number) => void;
  autoDetectCountries: string;
  onAutoDetectCountriesChange: (value: string) => void;
}

export function CurrencyRateValueFields({
  exchangeRateToUSD,
  isUsdPivot,
  onExchangeRateChange,
  autoDetectCountries,
  onAutoDetectCountriesChange,
}: CurrencyRateValueFieldsProps) {
  const { t } = useTranslation();
  return (
    <>
      <div>
        <AppInput
          label={t("admin.financials.currencies.rateLabel")}
          type="number" step="0.0001"
          value={isUsdPivot ? 1.0 : exchangeRateToUSD}
          disabled={isUsdPivot}
          onChange={(e) => onExchangeRateChange(Number(e.target.value))}
        />
        <span className="block text-[11px] text-on-surface-variant mt-1">
          {isUsdPivot ? "USD = 1.0 (Fixed internal FX pivot)" : t("admin.financials.currencies.rateHint")}
        </span>
      </div>

      <div>
        <AppInput
          label={t("admin.financials.currencies.countriesLabel")} placeholder="SA, KSA"
          value={autoDetectCountries} onChange={(e) => onAutoDetectCountriesChange(e.target.value)} dir="ltr"
        />
        <span className="block text-[11px] text-on-surface-variant mt-1">{t("admin.financials.currencies.countriesHint")}</span>
      </div>
    </>
  );
}
