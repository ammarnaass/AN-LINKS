"use client";

import React, { createContext, useCallback, useContext, useMemo } from "react";
import {
  BASELINE_RATES_TO_USD,
  convertMoney,
  formatMoney,
  normalizeCurrencyCode,
  resolveCurrencySpec,
  type PublicCurrencyDTO,
} from "@/shared/lib/money";
import { useTranslation } from "@/shared/i18n";
import {
  buildCurrencySpecMap,
  createFallbackCurrencyContext,
  STORAGE_CURRENCY_KEY,
  type UserCurrencyContextValue,
} from "./currency-context.helpers";
import { useCurrencyCatalogSync } from "./useCurrencyCatalogSync";

export type { UserCurrencyContextValue } from "./currency-context.helpers";

const UserCurrencyContext = createContext<UserCurrencyContextValue | null>(null);

export interface UserCurrencyProviderProps {
  children: React.ReactNode;
  initialCurrencyCode?: string;
  initialBaseCurrency?: string;
  initialCurrencies?: PublicCurrencyDTO[];
}

export function UserCurrencyProvider({
  children,
  initialCurrencyCode,
  initialBaseCurrency,
  initialCurrencies,
}: UserCurrencyProviderProps) {
  const { locale } = useTranslation();
  const { currencies, baseCode, activeCode, setActiveCode, isReady } = useCurrencyCatalogSync({
    initialCurrencyCode,
    initialBaseCurrency,
    initialCurrencies,
  });

  const setCurrency = useCallback(
    async (code: string) => {
      const normalized = normalizeCurrencyCode(code);
      if (!normalized) return;
      if (currencies.some((c) => c.code === normalized)) setActiveCode(normalized);
      try {
        localStorage.setItem(STORAGE_CURRENCY_KEY, normalized);
      } catch {
        // Ignore storage errors in private mode
      }
      try {
        await fetch("/api/currencies/select", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ currency: normalized }),
        });
      } catch {
        // Cookie write retry ignored silently offline
      }
    },
    [currencies, setActiveCode]
  );

  const specMap = useMemo(() => buildCurrencySpecMap(currencies), [currencies]);
  const baseCurrency = useMemo(
    () => specMap.map[baseCode] || currencies.find((c) => c.isBaseCurrency) || resolveCurrencySpec(baseCode, currencies),
    [specMap.map, baseCode, currencies]
  );
  const activeCurrency = useMemo(() => specMap.map[activeCode] || baseCurrency, [specMap.map, activeCode, baseCurrency]);

  const convertPrice = useCallback(
    (amount: number, fromCurrency?: string | null, toCurrency?: string | null) =>
      convertMoney({
        amount,
        fromCurrency: fromCurrency || baseCurrency.code,
        toCurrency: toCurrency || activeCurrency.code,
        specs: specMap.map,
        rates: specMap.rates,
        fallbackRates: BASELINE_RATES_TO_USD,
      }),
    [baseCurrency.code, activeCurrency.code, specMap]
  );

  const formatPrice = useCallback(
    (amount: number, fromCurrency?: string | null, toCurrency?: string | null) => {
      const targetCode = normalizeCurrencyCode(toCurrency || activeCurrency.code);
      const targetSpec = specMap.map[targetCode] || activeCurrency;
      return formatMoney(convertPrice(amount, fromCurrency, targetCode), targetSpec, locale);
    },
    [activeCurrency, specMap.map, convertPrice, locale]
  );

  const value = useMemo<UserCurrencyContextValue>(
    () => ({ activeCurrency, baseCurrency, currencies, isReady, setCurrency, convertPrice, formatPrice }),
    [activeCurrency, baseCurrency, currencies, isReady, setCurrency, convertPrice, formatPrice]
  );

  return <UserCurrencyContext.Provider value={value}>{children}</UserCurrencyContext.Provider>;
}

/** Reads the active user currency context with safe defaults for isolated test renders. */
export function useUserCurrency(): UserCurrencyContextValue {
  const ctx = useContext(UserCurrencyContext);
  const { locale } = useTranslation();
  return useMemo(() => ctx ?? createFallbackCurrencyContext(locale), [ctx, locale]);
}
