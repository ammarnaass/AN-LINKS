"use client";

import { useEffect, useMemo, useState } from "react";
import { PRICING_PLANS } from "@/features/landing/constants/pricing-plans";
import {
  AppliedCoupon,
  CurrencyOption,
  DEFAULT_CHECKOUT_CURRENCIES,
  LiveSubscriptionPlan,
  PricingBreakdown,
  SUBSCRIPTION_VAT_RATE,
  computeSubscriptionPricingBreakdown,
  fetchLiveCheckoutCatalog,
  resolvePlanPriceAmount,
} from "../utils/pricing-calculator";

export interface UseSubscriptionCheckoutOptions {
  planSlug: string;
  initialYearly?: boolean;
  initialLivePlans?: LiveSubscriptionPlan[];
  initialCurrencyCode?: string;
  initialVatRate?: number;
  locale?: string;
}

export interface UseSubscriptionCheckoutResult {
  isYearly: boolean;
  setIsYearly: (val: boolean) => void;
  selectedGateway: string;
  setSelectedGateway: (gw: string) => void;
  selectedCurrencyCode: string;
  setSelectedCurrencyCode: (code: string) => void;
  liveCurrencies: CurrencyOption[];
  activeCurrency: CurrencyOption;
  couponCode: string;
  setCouponCode: (code: string) => void;
  appliedCoupon: AppliedCoupon | null;
  couponStatusMsg: string | null;
  isValidatingCoupon: boolean;
  isSubmitting: boolean;
  errorMessage: string | null;
  setErrorMessage: (msg: string | null) => void;
  isSuccess: boolean;
  setIsSuccess: (val: boolean) => void;
  monthlySubtotal: number;
  yearlyMonthlyEquiv: number;
  breakdown: PricingBreakdown;
  handleValidateCoupon: () => Promise<void>;
  handleCheckout: () => Promise<void>;
}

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

  useEffect(() => {
    setIsYearly(initialYearly);
  }, [initialYearly]);

  useEffect(() => {
    setAppliedCoupon(null);
    setCouponStatusMsg(null);
  }, [planSlug]);

  useEffect(() => {
    if (initialLivePlans?.length) setLivePlans(initialLivePlans);
  }, [initialLivePlans]);

  useEffect(() => {
    let active = true;
    fetchLiveCheckoutCatalog().then(({ plans, currencies, detectedCurrency, vatRate }) => {
      if (!active) return;
      if (plans) setLivePlans(plans);
      if (typeof vatRate === "number") setServerVatRate(vatRate);
      if (currencies) {
        setLiveCurrencies(currencies);
        if (detectedCurrency && currencies.some((m) => m.code === detectedCurrency)) {
          setSelectedCurrencyCode(detectedCurrency);
        }
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const activeCurrency = useMemo(
    () => liveCurrencies.find((c) => c.code === selectedCurrencyCode) || liveCurrencies[0],
    [liveCurrencies, selectedCurrencyCode]
  );

  const effectivePrices = useMemo(() => {
    const liveMatch = livePlans.find((p) => p.slug === planSlug);
    if (liveMatch?.prices?.length) return liveMatch.prices;
    return PRICING_PLANS.find((p) => p.id === planSlug)?.prices;
  }, [livePlans, planSlug]);

  const monthlySubtotal = useMemo(
    () =>
      resolvePlanPriceAmount({
        planSlug,
        prices: effectivePrices,
        cycle: "MONTHLY",
        targetCurrency: activeCurrency.code,
        currencies: liveCurrencies,
      }),
    [planSlug, effectivePrices, activeCurrency.code, liveCurrencies]
  );

  const yearlySubtotal = useMemo(
    () =>
      resolvePlanPriceAmount({
        planSlug,
        prices: effectivePrices,
        cycle: "YEARLY",
        targetCurrency: activeCurrency.code,
        currencies: liveCurrencies,
      }),
    [planSlug, effectivePrices, activeCurrency.code, liveCurrencies]
  );

  const yearlyMonthlyEquiv = Math.round(yearlySubtotal / 12);
  const breakdown = useMemo(
    () =>
      computeSubscriptionPricingBreakdown({
        subtotal: isYearly ? yearlySubtotal : monthlySubtotal,
        coupon: appliedCoupon,
        vatRate: serverVatRate,
      }),
    [isYearly, yearlySubtotal, monthlySubtotal, appliedCoupon, serverVatRate]
  );

  const setCouponCode = (code: string) => {
    setCouponCodeState(code.toUpperCase());
    setAppliedCoupon(null);
    setCouponStatusMsg(null);
  };

  const handleValidateCoupon = async () => {
    const clean = couponCode.trim().toUpperCase();
    if (!clean) return;
    setIsValidatingCoupon(true);
    setCouponStatusMsg(null);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/subscriptions/validate-coupon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: clean, planSlug, amount: breakdown.subtotal }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.valid || !json.coupon) {
        setAppliedCoupon(null);
        setCouponStatusMsg(json.error || (locale === "ar" ? "كود الخصم غير صالح" : "Invalid coupon code"));
        return;
      }
      const coupon: AppliedCoupon = {
        code: String(json.coupon.code || clean),
        discountType: String(json.coupon.discountType || "PERCENTAGE"),
        discountValue: Number(json.coupon.discountValue || 0),
      };
      setAppliedCoupon(coupon);
      const label =
        coupon.discountType === "PERCENTAGE"
          ? `${coupon.discountValue}%`
          : `${coupon.discountValue} ${activeCurrency.symbol}`;
      setCouponStatusMsg(locale === "ar" ? `تم تطبيق خصم ${label} بنجاح` : `Discount (${label}) applied`);
    } catch {
      setCouponStatusMsg(locale === "ar" ? "تعذر التحقق من الكوبون" : "Failed to validate coupon");
    } finally {
      setIsValidatingCoupon(false);
    }
  };

  const handleCheckout = async () => {
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/subscriptions/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planSlug,
          billingCycle: isYearly ? "YEARLY" : "MONTHLY",
          gatewayCode: selectedGateway,
          currency: activeCurrency.code,
          couponCode: appliedCoupon?.code || couponCode.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || (locale === "ar" ? "فشل إتمام طلب الاشتراك" : "Checkout failed"));
      }
      if (!data.activated && (data.redirectUrl || data.checkoutUrl)) {
        window.location.href = data.redirectUrl || data.checkoutUrl;
        return;
      }
      if (data.activated || data.success) setIsSuccess(true);
    } catch (err) {
      const fallbackErr = locale === "ar" ? "حدث خطأ غير متوقع أثناء الدفع" : "Unexpected payment error";
      setErrorMessage(err instanceof Error ? err.message : fallbackErr);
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
