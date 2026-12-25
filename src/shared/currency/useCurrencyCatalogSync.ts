"use client";

import { useEffect, useState } from "react";
import { normalizeCurrencyCode, type CurrencySpec, type PublicCurrencyDTO } from "@/shared/lib/money";
import { currencyDtoToSpec, DEFAULT_FALLBACK_CURRENCIES, STORAGE_CURRENCY_KEY } from "./currency-context.helpers";

export function useCurrencyCatalogSync(params: {
  initialCurrencyCode?: string;
  initialBaseCurrency?: string;
  initialCurrencies?: PublicCurrencyDTO[];
}) {
  const { initialCurrencyCode, initialBaseCurrency, initialCurrencies } = params;
  const [currencies, setCurrencies] = useState<CurrencySpec[]>(() =>
    initialCurrencies?.length ? initialCurrencies.map(currencyDtoToSpec) : DEFAULT_FALLBACK_CURRENCIES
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
      .then(
        (
          data: {
            success?: boolean;
            baseCurrency?: string;
            effectiveCurrency?: string;
            detectedCurrency?: string;
            currencies?: PublicCurrencyDTO[];
          } | null
        ) => {
          if (!mounted || !data?.success || !Array.isArray(data.currencies) || data.currencies.length === 0) return;
          const nextSpecs = data.currencies.map(currencyDtoToSpec);
          setCurrencies(nextSpecs);
          const serverBase = normalizeCurrencyCode(
            data.baseCurrency || nextSpecs.find((s) => s.isBaseCurrency)?.code || "USD"
          );
          setBaseCode(serverBase);
          const serverEffective = normalizeCurrencyCode(data.effectiveCurrency || data.detectedCurrency || serverBase);
          if (nextSpecs.some((s) => s.code === serverEffective)) setActiveCode(serverEffective);
          setIsReady(true);
        }
      )
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const onStorage = (ev: StorageEvent) => {
      if (ev.key !== STORAGE_CURRENCY_KEY || !ev.newValue) return;
      const next = normalizeCurrencyCode(ev.newValue);
      if (currencies.some((c) => c.code === next)) setActiveCode(next);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [currencies]);

  return { currencies, baseCode, activeCode, setActiveCode, isReady };
}
