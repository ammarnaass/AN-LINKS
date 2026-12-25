"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getCheckoutCopy } from "../utils/checkout-copy";
import { clearCachedDashboardPlan } from "@/features/dashboard";
import { submitSubscriptionCheckoutAction, validateSubscriptionCouponAction } from "./checkout-actions.helper";
import { resolveSubscriptionPricing } from "./checkout-pricing.helper";
import { useCheckoutCatalogSync } from "./useCheckoutCatalogSync";
import type { AppliedCoupon } from "../utils/pricing-calculator";
import type {
  UseSubscriptionCheckoutOptions,
  UseSubscriptionCheckoutResult,
} from "../types/subscription-checkout.types";

export type { UseSubscriptionCheckoutOptions, UseSubscriptionCheckoutResult };

export function useSubscriptionCheckout({
  planSlug,
  initialYearly = false,
  initialLivePlans,
  initialCurrencyCode,
  initialVatRate,
  locale = "ar",
}: UseSubscriptionCheckoutOptions): UseSubscriptionCheckoutResult {
  const [isYearly, setIsYearly] = useState(initialYearly);
  const [couponCode, setCouponCodeState] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null);
  const [couponStatusMsg, setCouponStatusMsg] = useState<string | null>(null);
  const [isValidatingCoupon, setIsValidatingCoupon] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  const clearError = useCallback(() => setErrorMessage(null), []);
  const {
    liveGateways,
    selectedGateway,
    setSelectedGateway,
    selectedCurrencyCode,
    setSelectedCurrencyCode,
    liveCurrencies,
    livePlans,
    serverVatRate,
  } = useCheckoutCatalogSync({
    initialLivePlans,
    initialCurrencyCode,
    initialVatRate,
    onCurrencyChange: clearError,
  });

  useEffect(() => { setIsYearly(initialYearly); }, [initialYearly]);
  useEffect(() => { setAppliedCoupon(null); setCouponStatusMsg(null); }, [planSlug]);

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
