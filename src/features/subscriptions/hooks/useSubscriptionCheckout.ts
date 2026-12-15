"use client";

import { useEffect, useMemo, useState } from "react";
import { getCheckoutCopy } from "../utils/checkout-copy";
import { submitSubscriptionCheckoutAction, validateSubscriptionCouponAction } from "./checkout-actions.helper";
import { resolveSubscriptionPricing } from "./checkout-pricing.helper";
import {
  AppliedCoupon,
  CurrencyOption,
  DEFAULT_CHECKOUT_CURRENCIES,
  LiveSubscriptionPlan,
  SUBSCRIPTION_VAT_RATE,
  fetchLiveCheckoutCatalog,
} from "../utils/pricing-calculator";
import type {
  UseSubscriptionCheckoutOptions,
  UseSubscriptionCheckoutResult,
} from "../types/subscription-checkout.types";

export type { UseSubscriptionCheckoutOptions, UseSubscriptionCheckoutResult };

export function useSubscriptionCheckout({
  planSlug,
  initialYearly = false,
  initialLivePlans,
  initialCurrencyCode = "SAR",
  initialVatRate,
  locale = "ar",
}: UseSubscriptionCheckoutOptions): UseSubscriptionCheckoutResult {
  const [isYearly, setIsYearly] = useState(initialYearly);
  const [selectedGateway, setSelectedGateway] = useState("mada");
  const [selectedCurrencyCode, setSelectedCurrencyCode] = useState(initialCurrencyCode);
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
    let active = true;
    fetchLiveCheckoutCatalog().then(({ plans, currencies, detectedCurrency, vatRate }) => {
      if (!active) return;
      if (plans) setLivePlans(plans);
      if (typeof vatRate === "number") setServerVatRate(vatRate);
      if (currencies) {
        setLiveCurrencies(currencies);
        if (detectedCurrency && currencies.some((m) => m.code === detectedCurrency)) setSelectedCurrencyCode(detectedCurrency);
      }
    });
    return () => { active = false; };
  }, []);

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
      const res = await validateSubscriptionCouponAction({ cleanCode, planSlug, subtotal: breakdown.subtotal, currencySymbol: activeCurrency.symbol, locale });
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
      if (res.activated) setIsSuccess(true);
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
