"use client";

import React from "react";
import { ChevronLeft, ChevronRight, Globe, Loader2, ShieldCheck } from "lucide-react";
import { getDictionary, useTranslation } from "@/shared/i18n";
import type { UseSubscriptionCheckoutResult } from "../hooks/useSubscriptionCheckout";
import {
  CheckoutBillingCycleToggle,
  CheckoutCouponAndBreakdown,
  CheckoutGatewayGrid,
} from "./CheckoutPanelSections";

export interface CheckoutPaymentPanelProps {
  checkout: UseSubscriptionCheckoutResult;
  title?: string;
}

export function CheckoutPaymentPanel({ checkout, title }: CheckoutPaymentPanelProps) {
  const { locale, isRtl, t } = useTranslation();
  const gatewaysDict = getDictionary(locale).checkout.gateways as Record<string, string>;
  const {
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
    monthlySubtotal,
    yearlyMonthlyEquiv,
    breakdown,
    handleValidateCoupon,
    handleCheckout,
  } = checkout;

  const SubmitArrow = isRtl ? ChevronLeft : ChevronRight;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 pb-2 border-b border-outline-variant/15">
        <h3 className="text-base sm:text-lg font-black text-on-surface">{title || t("checkout.panelTitle")}</h3>
        <div className="flex items-center gap-1.5 bg-surface-container-high px-2.5 py-1 rounded-xl border border-outline-variant/30 text-xs">
          <Globe className="w-3.5 h-3.5 text-primary" />
          <select
            aria-label={t("checkout.currencyLabel")}
            value={selectedCurrencyCode}
            onChange={(e) => setSelectedCurrencyCode(e.target.value)}
            className="bg-transparent font-bold text-on-surface text-xs focus:outline-none cursor-pointer"
          >
            {liveCurrencies.map((c) => (
              <option key={c.code} value={c.code} className="bg-surface text-on-surface">
                {c.flag} {c.code} ({c.symbol})
              </option>
            ))}
          </select>
        </div>
      </div>

      <CheckoutBillingCycleToggle
        isYearly={isYearly}
        onSelectYearly={setIsYearly}
        monthlySubtotal={monthlySubtotal}
        yearlyMonthlyEquiv={yearlyMonthlyEquiv}
        currencySymbol={activeCurrency.symbol}
      />

      <CheckoutGatewayGrid
        selectedGateway={selectedGateway}
        onSelectGateway={setSelectedGateway}
        gatewaysDict={gatewaysDict}
        selectedCurrencyCode={selectedCurrencyCode}
        liveGateways={checkout.liveGateways}
      />

      <CheckoutCouponAndBreakdown
        couponCode={couponCode}
        onCouponChange={setCouponCode}
        isValidatingCoupon={isValidatingCoupon}
        onValidateCoupon={handleValidateCoupon}
        couponStatusMsg={couponStatusMsg}
        appliedCouponCode={appliedCoupon?.code}
        breakdown={breakdown}
        currencySymbol={activeCurrency.symbol}
      />

      {errorMessage && (
        <div className="p-3 rounded-xl bg-error/10 border border-error/30 text-error text-xs font-bold">
          {errorMessage}
        </div>
      )}

      <div className="space-y-2.5 pt-1">
        <button
          type="button"
          onClick={handleCheckout}
          disabled={isSubmitting}
          className="w-full py-3.5 px-6 rounded-xl font-black text-sm bg-primary text-on-primary hover:brightness-110 active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-lg disabled:opacity-50 cursor-pointer"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{t("checkout.processing")}</span>
            </>
          ) : (
            <>
              <span>
                {t("checkout.confirmPay")} ({breakdown.totalWithVat} {activeCurrency.symbol})
              </span>
              <SubmitArrow className="w-4 h-4" />
            </>
          )}
        </button>
        <div className="flex items-center justify-center gap-1.5 text-[11px] text-on-surface-variant">
          <ShieldCheck className="w-3.5 h-3.5 text-primary" />
          <span>{t("checkout.securityNote")}</span>
        </div>
      </div>
    </div>
  );
}
