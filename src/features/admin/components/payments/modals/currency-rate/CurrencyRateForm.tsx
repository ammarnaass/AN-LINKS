"use client";

import React from "react";
import type { AdminCurrencyItem } from "../../../../types/admin.types";
import type { CurrencyRateFormController } from "../../../../hooks/financials/useCurrencyRateForm";
import { CurrencyRateNameFields } from "./CurrencyRateNameFields";
import { CurrencySymbolDecimalsFields } from "./CurrencySymbolDecimalsFields";
import { CurrencyRateValueFields } from "./CurrencyRateValueFields";
import { CurrencyStatusToggles } from "./CurrencyStatusToggles";
import { CurrencyRateFormFooter } from "./CurrencyRateFormFooter";

export interface CurrencyRateFormProps {
  form: CurrencyRateFormController;
  currency: AdminCurrencyItem;
  isUsdPivot: boolean;
  isSaving: boolean;
  onClose: () => void;
}

export function CurrencyRateForm({
  form,
  currency,
  isUsdPivot,
  isSaving,
  onClose,
}: CurrencyRateFormProps) {
  return (
    <form onSubmit={form.handleSubmit} className="space-y-4">
      <CurrencyRateNameFields
        nameAr={form.nameAr} nameEn={form.nameEn}
        onNameArChange={form.setNameAr} onNameEnChange={form.setNameEn}
      />
      <CurrencySymbolDecimalsFields
        symbol={form.symbol} symbolEn={form.symbolEn} decimals={form.decimals}
        onSymbolChange={form.setSymbol} onSymbolEnChange={form.setSymbolEn}
        onDecimalsChange={form.setDecimals}
      />
      <CurrencyRateValueFields
        exchangeRateToUSD={form.exchangeRateToUSD} isUsdPivot={isUsdPivot}
        onExchangeRateChange={form.setExchangeRateToUSD}
        autoDetectCountries={form.autoDetectCountries}
        onAutoDetectCountriesChange={form.setAutoDetectCountries}
      />
      <CurrencyStatusToggles
        isActive={form.isActive} onActiveChange={form.setIsActive}
        isRateLocked={form.isRateLocked} onRateLockedChange={form.setIsRateLocked}
        isBaseCurrency={form.isBaseCurrency} onBaseCurrencyChange={form.setIsBaseCurrency}
        isBaseCurrencyLocked={currency.isBaseCurrency}
        isUsdPivot={isUsdPivot}
      />
      <CurrencyRateFormFooter isSaving={isSaving} onClose={onClose} />
    </form>
  );
}
