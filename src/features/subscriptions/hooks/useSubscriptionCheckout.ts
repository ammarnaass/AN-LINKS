"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useUserCurrency } from "@/shared/currency/UserCurrencyProvider";
import { getCheckoutCopy } from "../utils/checkout-copy";
import { clearCachedDashboardPlan } from "@/features/dashboard";
import { submitSubscriptionCheckoutAction, validateSubscriptionCouponAction } from "./checkout-actions.helper";
import { resolveSubscriptionPricing } from "./checkout-pricing.helper";
import {
  SUBSCRIPTION_GATEWAY_IDS,
  isGatewaySupportedForCurrency,
} from "../utils/gateway-options";
import {
  AppliedCoupon,
  CurrencyOption,
  DEFAULT_CHECKOUT_CURRENCIES,
  LiveSubscriptionPlan,
  PublicGatewayOption,
  SUBSCRIPTION_VAT_RATE,
  fetchLiveCheckoutCatalog,
} from "../utils/pricing-calculator";
import type {
  UseSubscriptionCheckoutOptions,
  UseSubscriptionCheckoutResult,
} from "../types/subscription-checkout.types";

export type { UseSubscriptionCheckoutOptions, UseSubscriptionCheckoutResult };

function pickCompatibleGateway(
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

export function useSubscriptionCheckout({
  planSlug,
  initialYearly = false,
  initialLivePlans,
  initialCurrencyCode,
  initialVatRate,
  locale = "ar",
}: UseSubscriptionCheckoutOptions): UseSubscriptionCheckoutResult {
  const { activeCurrency: globalCurrency, isReady: isCurrencyReady, setCurrency: persistGlobalCurrency } =
    useUserCurrency();
  const resolvedInitialCurrency = (initialCurrencyCode || globalCurrency.code || "USD").toUpperCase();

  const [isYearly, setIsYearly] = useState(initialYearly);
  const [liveGateways, setLiveGateways] = useState<PublicGatewayOption[] | undefined>(undefined);
  const [selectedGateway, setSelectedGateway] = useState(() =>
    pickCompatibleGateway("stripe", resolvedInitialCurrency)
  );
  const [selectedCurrencyCode, setSelectedCurrencyCodeState] = useState(resolvedInitialCurrency);
  const [hasUserChosenCurrency, setHasUserChosenCurrency] = useState(Boolean(initialCurrencyCode));
  const [liveCurrencies, setLiveCurrencies] = useState<CurrencyOption[]>(DEFAULT_CHECKOUT_CURRENCIES);
  const [livePlans, setLivePlans] = useState<LiveSubscriptionPlan[]>(initialLivePlans || []);
  const [serverVatRate, setServerVatRate] = useState<number>(initialVatRate ?? SUBSCRIPTION_VAT_RATE);
  const [couponCode, setCouponCodeState] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null);
  const [couponStatusMsg, setCouponStatusMsg] = useState<string | null>(null);
  const [isValidatingCoupon, setIsValidatingCoupon] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => { setIsYearly(initialYearly); }, [initialYearly]);
  useEffect(() => { setAppliedCoupon(null); setCouponStatusMsg(null); }, [planSlug]);
  useEffect(() => { if (initialLivePlans?.length) setLivePlans(initialLivePlans); }, [initialLivePlans]);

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
      setErrorMessage(null);
      void persistGlobalCurrency(normalized);
    },
    [liveGateways, persistGlobalCurrency]
  );

  const { activeCurrency, monthlySubtotal, yearlyMonthlyEquiv, breakdown } = useMemo(
    () =>
      resolveSubscriptionPricing({
        planSlug,
        isYearly,
        livePlans,
        liveCurrencies,
        selectedCurrencyCode,
        appliedCoupon,
        vatRate: serverVatRate,
      }),
    [planSlug, isYearly, livePlans, liveCurrencies, selectedCurrencyCode, appliedCoupon, serverVatRate]
  );

  const setCouponCode = (code: string) => {
    setCouponCodeState(code.toUpperCase());
    setAppliedCoupon(null);
    setCouponStatusMsg(null);
  };

  const handleValidateCoupon = async () => {
    const cleanCode = couponCode.trim().toUpperCase();
    if (!cleanCode) return;
    setIsValidatingCoupon(true);
    setCouponStatusMsg(null);
    setErrorMessage(null);
    try {
      const res = await validateSubscriptionCouponAction({
        cleanCode,
        planSlug,
        subtotal: breakdown.subtotal,
        currencyCode: activeCurrency.code,
        currencySymbol: activeCurrency.symbol,
        locale,
      });
      setAppliedCoupon(res.coupon);
      setCouponStatusMsg(res.statusMsg);
    } catch {
      setCouponStatusMsg(getCheckoutCopy(locale).couponValidateError);
    } finally {
      setIsValidatingCoupon(false);
    }
  };

  const handleCheckout = async () => {
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const res = await submitSubscriptionCheckoutAction({
        planSlug,
        isYearly,
        gatewayCode: selectedGateway,
        currency: activeCurrency.code,
        couponCode: appliedCoupon?.code || couponCode.trim() || undefined,
        locale,
      });
      if (res.redirectUrl) {
        window.location.href = res.redirectUrl;
        return;
      }
      if (res.activated) {
        clearCachedDashboardPlan();
        setIsSuccess(true);
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : getCheckoutCopy(locale).unexpectedError);
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    isYearly,
    setIsYearly,
    selectedGateway,
    setSelectedGateway,
    liveGateways,
    livePlans,
    selectedCurrencyCode,
    setSelectedCurrencyCode,
    liveCurrencies,
    activeCurrency,
    couponCode,
    setCouponCode,
    appliedCoupon,
    couponStatusMsg,
    isValidatingCoupon,
    isSubmitting,
    errorMessage,
    setErrorMessage,
    isSuccess,
    setIsSuccess,
    monthlySubtotal,
    yearlyMonthlyEquiv,
    breakdown,
    handleValidateCoupon,
    handleCheckout,
  };
}
