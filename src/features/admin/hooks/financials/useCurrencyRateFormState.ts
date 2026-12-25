"use client";

import { useEffect, useState } from "react";
import type { AdminCurrencyItem } from "../../types/admin.types";
import type { CurrencyRateStatusMessage } from "../../types/currency-rate.types";

export interface CurrencyRateFormStateParams {
  currency: AdminCurrencyItem | null;
  isOpen: boolean;
}

/** Owns currency-rate form fields and resets them from the selected currency on open. */
export function useCurrencyRateFormState({ currency, isOpen }: CurrencyRateFormStateParams) {
  const [nameAr, setNameAr] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [symbol, setSymbol] = useState("");
  const [symbolEn, setSymbolEn] = useState("");
  const [decimals, setDecimals] = useState<number>(2);
  const [exchangeRateToUSD, setExchangeRateToUSD] = useState<number>(1);
  const [autoDetectCountries, setAutoDetectCountries] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [isRateLocked, setIsRateLocked] = useState(false);
  const [isBaseCurrency, setIsBaseCurrency] = useState(false);
  const [statusMessage, setStatusMessage] = useState<CurrencyRateStatusMessage | null>(null);

  useEffect(() => {
    if (currency) {
      setNameAr(currency.nameAr || "");
      setNameEn(currency.nameEn || currency.code);
      setSymbol(currency.symbol || "");
      setSymbolEn(currency.symbolEn || currency.code);
      setDecimals(currency.decimals ?? 2);
      setExchangeRateToUSD(currency.exchangeRateToUSD || 1);
      setAutoDetectCountries(currency.autoDetectCountries?.join(", ") || "");
      setIsActive(currency.isActive ?? true);
      setIsRateLocked(currency.isRateLocked ?? currency.code === "USD");
      setIsBaseCurrency(currency.isBaseCurrency ?? false);
      setStatusMessage(null);
    }
  }, [currency, isOpen]);

  return {
    nameAr,
    setNameAr,
    nameEn,
    setNameEn,
    symbol,
    setSymbol,
    symbolEn,
    setSymbolEn,
    decimals,
    setDecimals,
    exchangeRateToUSD,
    setExchangeRateToUSD,
    autoDetectCountries,
    setAutoDetectCountries,
    isActive,
    setIsActive,
    isRateLocked,
    setIsRateLocked,
    isBaseCurrency,
    setIsBaseCurrency,
    statusMessage,
    setStatusMessage,
  };
}

export type CurrencyRateFormState = ReturnType<typeof useCurrencyRateFormState>;
