"use client";

import { useCallback, useEffect, useState } from "react";
import { useUserCurrency } from "@/shared/currency/UserCurrencyProvider";
import {
  SUBSCRIPTION_GATEWAY_IDS,
  isGatewaySupportedForCurrency,
} from "../utils/gateway-options";
import {
  CurrencyOption,
  DEFAULT_CHECKOUT_CURRENCIES,
  LiveSubscriptionPlan,
  PublicGatewayOption,
  SUBSCRIPTION_VAT_RATE,
  fetchLiveCheckoutCatalog,
} from "../utils/pricing-calculator";

export function pickCompatibleGateway(
  currentGateway: string,
  currencyCode: string,
  liveGateways?: PublicGatewayOption[]
): string {
  if (isGatewaySupportedForCurrency(currentGateway, currencyCode, liveGateways)) {
    return currentGateway;
  }
  if (liveGateways?.length) {
    const match = liveGateways.find(
      (g) => !g.supportedCurrencies?.length || g.supportedCurrencies.includes(currencyCode)
    );
    if (match) return match.code;
  }
  const fallbackMatch = SUBSCRIPTION_GATEWAY_IDS.find((g) =>
    isGatewaySupportedForCurrency(g.id, currencyCode, liveGateways)
  );
  return fallbackMatch?.id || "stripe";
}

interface UseCheckoutCatalogSyncArgs {
  initialLivePlans?: LiveSubscriptionPlan[];
  initialCurrencyCode?: string;
  initialVatRate?: number;
  onCurrencyChange: () => void;
}

export function useCheckoutCatalogSync({
  initialLivePlans,
  initialCurrencyCode,
  initialVatRate,
  onCurrencyChange,
}: UseCheckoutCatalogSyncArgs) {
  const { activeCurrency: globalCurrency, isReady: isCurrencyReady, setCurrency: persistGlobalCurrency } =
    useUserCurrency();
  const resolvedInitialCurrency = (initialCurrencyCode || globalCurrency.code || "USD").toUpperCase();

  const [liveGateways, setLiveGateways] = useState<PublicGatewayOption[] | undefined>(undefined);
  const [selectedGateway, setSelectedGateway] = useState(() =>
    pickCompatibleGateway("stripe", resolvedInitialCurrency)
  );
  const [selectedCurrencyCode, setSelectedCurrencyCodeState] = useState(resolvedInitialCurrency);
  const [hasUserChosenCurrency, setHasUserChosenCurrency] = useState(Boolean(initialCurrencyCode));
  const [liveCurrencies, setLiveCurrencies] = useState<CurrencyOption[]>(DEFAULT_CHECKOUT_CURRENCIES);
  const [livePlans, setLivePlans] = useState<LiveSubscriptionPlan[]>(initialLivePlans || []);
  const [serverVatRate, setServerVatRate] = useState<number>(initialVatRate ?? SUBSCRIPTION_VAT_RATE);

  useEffect(() => {
    if (initialLivePlans?.length) setLivePlans(initialLivePlans);
  }, [initialLivePlans]);

  useEffect(() => {
    if (initialCurrencyCode) {
      setSelectedCurrencyCodeState(initialCurrencyCode.toUpperCase());
      setSelectedGateway((prev) => pickCompatibleGateway(prev, initialCurrencyCode.toUpperCase(), liveGateways));
    } else if (isCurrencyReady && !hasUserChosenCurrency) {
      setSelectedCurrencyCodeState(globalCurrency.code);
      setSelectedGateway((prev) => pickCompatibleGateway(prev, globalCurrency.code, liveGateways));
    }
  }, [initialCurrencyCode, globalCurrency.code, isCurrencyReady, hasUserChosenCurrency, liveGateways]);

  useEffect(() => {
    let active = true;
    fetchLiveCheckoutCatalog().then(({ plans, currencies, gateways, detectedCurrency, vatRate }) => {
      if (!active) return;
      if (plans) setLivePlans(plans);
      if (gateways?.length) setLiveGateways(gateways);
      if (typeof vatRate === "number") setServerVatRate(vatRate);
      if (currencies) {
        setLiveCurrencies(currencies);
        if (!hasUserChosenCurrency && detectedCurrency && currencies.some((m) => m.code === detectedCurrency)) {
          setSelectedCurrencyCodeState(detectedCurrency);
          setSelectedGateway((prev) => pickCompatibleGateway(prev, detectedCurrency, gateways));
        }
      }
    });
    return () => { active = false; };
  }, [hasUserChosenCurrency]);

  const setSelectedCurrencyCode = useCallback(
    (code: string) => {
      const normalized = code.trim().toUpperCase();
      setHasUserChosenCurrency(true);
      setSelectedCurrencyCodeState(normalized);
      setSelectedGateway((prev) => pickCompatibleGateway(prev, normalized, liveGateways));
      onCurrencyChange();
      void persistGlobalCurrency(normalized);
    },
    [liveGateways, onCurrencyChange, persistGlobalCurrency]
  );

  return {
    liveGateways,
    selectedGateway,
    setSelectedGateway,
    selectedCurrencyCode,
    setSelectedCurrencyCode,
    liveCurrencies,
    livePlans,
    serverVatRate,
  };
}
