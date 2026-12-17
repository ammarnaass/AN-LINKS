"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  BASELINE_RATES_TO_USD,
  convertMoney,
  formatMoney,
  normalizeCurrencyCode,
  resolveCurrencySpec,
  type CurrencySpec,
  type PublicCurrencyDTO,
} from "@/shared/lib/money";
import { useTranslation } from "@/shared/i18n";

const STORAGE_CURRENCY_KEY = "anlinks_preferred_currency";

export interface UserCurrencyContextValue {
  activeCurrency: CurrencySpec;
  baseCurrency: CurrencySpec;
  currencies: CurrencySpec[];
  isReady: boolean;
  setCurrency: (code: string) => Promise<void>;
  convertPrice: (amount: number, fromCurrency?: string | null, toCurrency?: string | null) => number;
  formatPrice: (amount: number, fromCurrency?: string | null, toCurrency?: string | null) => string;
}

const DEFAULT_FALLBACK_LIST: CurrencySpec[] = [
  resolveCurrencySpec("USD"),
  resolveCurrencySpec("SAR"),
  resolveCurrencySpec("AED"),
  resolveCurrencySpec("KWD"),
  resolveCurrencySpec("EGP"),
  resolveCurrencySpec("EUR"),
];

function dtoToSpec(dto: PublicCurrencyDTO): CurrencySpec {
  const code = normalizeCurrencyCode(dto.code);
  const base = resolveCurrencySpec(code);
  return {
    ...base,
    nameAr: dto.nameAr || base.nameAr,
    nameEn: dto.nameEn || base.nameEn,
    symbol: dto.symbol || base.symbol,
    symbolEn: dto.symbolEn || base.symbolEn,
    decimals: dto.decimals ?? base.decimals,
    exchangeRateToUSD: dto.rate > 0 ? dto.rate : base.exchangeRateToUSD,
    isBaseCurrency: Boolean(dto.isBase),
    isActive: true,
    autoDetectCountries: dto.countries ?? base.autoDetectCountries,
  };
}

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
  const [currencies, setCurrencies] = useState<CurrencySpec[]>(() =>
    initialCurrencies?.length ? initialCurrencies.map(dtoToSpec) : DEFAULT_FALLBACK_LIST
  );
  const [baseCode, setBaseCode] = useState<string>(() => {
    if (initialBaseCurrency) return normalizeCurrencyCode(initialBaseCurrency);
    const flagged = initialCurrencies?.find((c) => c.isBase)?.code;
    return flagged ? normalizeCurrencyCode(flagged) : "USD";
  });
  const [activeCode, setActiveCode] = useState<string>(() =>
    normalizeCurrencyCode(initialCurrencyCode || initialBaseCurrency || "USD")
  );
  const [isReady, setIsReady] = useState<boolean>(Boolean(initialCurrencies?.length));

  useEffect(() => {
    let mounted = true;
    fetch("/api/currencies")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: {
        success?: boolean;
        baseCurrency?: string;
        effectiveCurrency?: string;
        detectedCurrency?: string;
        currencies?: PublicCurrencyDTO[];
      } | null) => {
        if (!mounted || !data?.success || !Array.isArray(data.currencies) || data.currencies.length === 0) {
          return;
        }
        const nextSpecs = data.currencies.map(dtoToSpec);
        setCurrencies(nextSpecs);
        const serverBase = normalizeCurrencyCode(
          data.baseCurrency || nextSpecs.find((s) => s.isBaseCurrency)?.code || "USD"
        );
        setBaseCode(serverBase);
        const serverEffective = normalizeCurrencyCode(
          data.effectiveCurrency || data.detectedCurrency || serverBase
        );
        if (nextSpecs.some((s) => s.code === serverEffective)) {
          setActiveCode(serverEffective);
        }
        setIsReady(true);
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const onStorage = (ev: StorageEvent) => {
      if (ev.key !== STORAGE_CURRENCY_KEY || !ev.newValue) return;
      const next = normalizeCurrencyCode(ev.newValue);
      if (currencies.some((c) => c.code === next)) {
        setActiveCode(next);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [currencies]);

  const setCurrency = useCallback(
    async (code: string) => {
      const normalized = normalizeCurrencyCode(code);
      if (!normalized) return;
      if (currencies.some((c) => c.code === normalized)) {
        setActiveCode(normalized);
      }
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
    [currencies]
  );

  const specMap = useMemo(() => {
    const map: Record<string, CurrencySpec> = {};
    const rates: Record<string, number> = { ...BASELINE_RATES_TO_USD };
    for (const c of currencies) {
      map[c.code] = c;
      if (c.exchangeRateToUSD > 0) rates[c.code] = c.exchangeRateToUSD;
    }
    return { map, rates };
  }, [currencies]);

  const baseCurrency = useMemo(
    () =>
      specMap.map[baseCode] ||
      currencies.find((c) => c.isBaseCurrency) ||
      resolveCurrencySpec(baseCode, currencies),
    [specMap.map, baseCode, currencies]
  );

  const activeCurrency = useMemo(
    () => specMap.map[activeCode] || baseCurrency,
    [specMap.map, activeCode, baseCurrency]
  );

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
      const converted = convertPrice(amount, fromCurrency, targetCode);
      return formatMoney(converted, targetSpec, locale);
    },
    [activeCurrency, specMap.map, convertPrice, locale]
  );

  const value = useMemo<UserCurrencyContextValue>(
    () => ({
      activeCurrency,
      baseCurrency,
      currencies,
      isReady,
      setCurrency,
      convertPrice,
      formatPrice,
    }),
    [activeCurrency, baseCurrency, currencies, isReady, setCurrency, convertPrice, formatPrice]
  );

  return <UserCurrencyContext.Provider value={value}>{children}</UserCurrencyContext.Provider>;
}

/** Reads the active user currency context with safe defaults for isolated test renders. */
export function useUserCurrency(): UserCurrencyContextValue {
  const ctx = useContext(UserCurrencyContext);
  const { locale } = useTranslation();

  return useMemo(() => {
    if (ctx) return ctx;
    const usd = resolveCurrencySpec("USD");
    const sar = resolveCurrencySpec("SAR");
    const specs: Record<string, CurrencySpec> = { USD: usd, SAR: sar };
    const convertPrice = (amount: number, from?: string | null, to?: string | null) =>
      convertMoney({ amount, fromCurrency: from || "USD", toCurrency: to || "USD", specs, rates: BASELINE_RATES_TO_USD });
    return {
      activeCurrency: usd,
      baseCurrency: usd,
      currencies: [usd, sar],
      isReady: false,
      setCurrency: async () => {},
      convertPrice,
      formatPrice: (amount, from, to) => {
        const tgt = normalizeCurrencyCode(to || "USD");
        return formatMoney(convertPrice(amount, from, tgt), specs[tgt] || usd, locale);
      },
    };
  }, [ctx, locale]);
}
