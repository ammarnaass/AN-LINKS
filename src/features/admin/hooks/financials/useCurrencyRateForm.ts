"use client";

import type React from "react";
import { useTranslation } from "@/shared/i18n";
import type { AdminCurrencyItem, UpdateCurrencyInput } from "../../types/admin.types";
import { buildCurrencyRateUpdateInput } from "../../utils/currency-rate.helpers";
import { useCurrencyRateFormState } from "./useCurrencyRateFormState";

export interface UseCurrencyRateFormParams {
  currency: AdminCurrencyItem | null;
  isOpen: boolean;
  onSave: (code: string, input: UpdateCurrencyInput) => Promise<boolean>;
  onClose: () => void;
}

/** Handles currency-rate form submission on top of the form field state. */
export function useCurrencyRateForm({
  currency,
  isOpen,
  onSave,
  onClose,
}: UseCurrencyRateFormParams) {
  const { t } = useTranslation();
  const state = useCurrencyRateFormState({ currency, isOpen });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    state.setStatusMessage(null);
    if (!currency) return;
    if (state.exchangeRateToUSD <= 0) {
      state.setStatusMessage({ type: "error", text: t("admin.financials.currencies.rateErrZero") });
      return;
    }
    const isUsdPivot = currency.code.toUpperCase() === "USD";
    const success = await onSave(
      currency.code,
      buildCurrencyRateUpdateInput({
        code: currency.code,
        nameAr: state.nameAr,
        nameEn: state.nameEn,
        symbol: state.symbol,
        symbolEn: state.symbolEn,
        decimals: state.decimals,
        exchangeRateToUSD: state.exchangeRateToUSD,
        isActive: state.isActive,
        isRateLocked: state.isRateLocked,
        isBaseCurrency: state.isBaseCurrency,
        autoDetectCountries: state.autoDetectCountries,
        isUsdPivot,
      })
    );
    if (success) {
      state.setStatusMessage({ type: "success", text: t("admin.financials.currencies.rateSaveOk") });
      setTimeout(() => onClose(), 1000);
    } else {
      state.setStatusMessage({ type: "error", text: t("admin.financials.currencies.rateSaveErr") });
    }
  };

  return { ...state, handleSubmit };
}

export type CurrencyRateFormController = ReturnType<typeof useCurrencyRateForm>;
