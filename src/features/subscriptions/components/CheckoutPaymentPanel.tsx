"use client";

import React from "react";
import { ChevronLeft, ChevronRight, Globe, Loader2, ShieldCheck } from "lucide-react";
import { getDictionary, useTranslation } from "@/shared/i18n";
import { UseSubscriptionCheckoutResult } from "../hooks/useSubscriptionCheckout";

const PAYMENT_GATEWAY_IDS = [
  { id: "mada", nameKey: "mada", badgeKey: "madaBadge", icon: "💳" },
  { id: "apple_pay", nameKey: "apple_pay", badgeKey: "apple_payBadge", icon: "🍏" },
  { id: "stc_pay", nameKey: "stc_pay", icon: "📱" },
  { id: "stripe", nameKey: "stripe", icon: "💳" },
  { id: "tamara", nameKey: "tamara", badgeKey: "tamaraBadge", icon: "✨" },
  { id: "tabby", nameKey: "tabby", badgeKey: "tabbyBadge", icon: "🛍️" },
] as const;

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
  const vatPercent = Math.round(breakdown.vatRate * 100);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 pb-2 border-b border-outline-variant/15">
        <h3 className="text-base sm:text-lg font-black text-on-surface">
          {title || t("checkout.panelTitle")}
        </h3>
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

      <div className="p-1 rounded-2xl bg-surface-container-high flex gap-1">
        <button
          type="button"
          onClick={() => setIsYearly(false)}
          className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            !isYearly ? "bg-surface text-primary shadow-sm" : "text-on-surface-variant hover:text-on-surface"
          }`}
        >
          {t("checkout.monthlyBtn")} ({monthlySubtotal} {activeCurrency.symbol})
        </button>
        <button
          type="button"
          onClick={() => setIsYearly(true)}
          className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            isYearly ? "bg-surface text-primary shadow-sm" : "text-on-surface-variant hover:text-on-surface"
          }`}
        >
          <span>
            {t("checkout.yearlyBtn")} ({yearlyMonthlyEquiv} {activeCurrency.symbol})
          </span>
          <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-primary/20 text-primary font-black">
            {t("checkout.saveBadge")}
          </span>
        </button>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-bold text-on-surface block">
          {t("checkout.selectMethod")}
        </label>
        <div className="grid grid-cols-2 gap-2">
          {PAYMENT_GATEWAY_IDS.map((gw) => {
            const name = gatewaysDict[gw.nameKey];
            const badge = "badgeKey" in gw ? gatewaysDict[gw.badgeKey] : undefined;
            return (
              <button
                key={gw.id}
                type="button"
                onClick={() => setSelectedGateway(gw.id)}
                className={`flex items-center gap-2 p-2.5 rounded-xl border text-start transition-all cursor-pointer ${
                  selectedGateway === gw.id
                    ? "border-primary bg-primary/10 text-primary ring-1 ring-primary shadow-xs"
                    : "border-outline-variant/30 bg-surface-container-low hover:bg-surface-container text-on-surface"
                }`}
              >
                <span className="text-base">{gw.icon}</span>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold truncate">{name}</div>
                  {badge && <div className="text-[10px] text-primary font-semibold truncate">{badge}</div>}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-bold text-on-surface block">
          {t("checkout.couponLabel")}
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            placeholder={t("checkout.couponPlaceholder")}
            value={couponCode}
            onChange={(e) => setCouponCode(e.target.value)}
            className="flex-1 px-3.5 py-2 rounded-xl border border-outline-variant/30 bg-surface text-on-surface text-xs focus:outline-none focus:border-primary font-mono"
          />
          <button
            type="button"
            disabled={isValidatingCoupon || !couponCode.trim()}
            onClick={handleValidateCoupon}
            className="px-4 py-2 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-xs font-bold text-primary border border-outline-variant/30 cursor-pointer disabled:opacity-50"
          >
            {isValidatingCoupon ? t("checkout.applying") : t("checkout.apply")}
          </button>
        </div>
        {couponStatusMsg && (
          <p className={`text-[11px] font-semibold ${appliedCoupon ? "text-emerald-400" : "text-error"}`}>
            {couponStatusMsg}
          </p>
        )}
      </div>

      <div className="p-3.5 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-1.5 text-xs">
        <div className="flex justify-between text-on-surface-variant">
          <span>{t("checkout.subtotalLabel")}</span>
          <span className="font-mono">
            {breakdown.subtotal} {activeCurrency.symbol}
          </span>
        </div>
        {breakdown.discountAmount > 0 && (
          <div className="flex justify-between text-emerald-400">
            <span>{t("checkout.discountLabel", { code: appliedCoupon?.code || "" })}</span>
            <span className="font-mono">
              -{breakdown.discountAmount} {activeCurrency.symbol}
            </span>
          </div>
        )}
        <div className="flex justify-between text-on-surface-variant">
          <span>{t("checkout.vatLabel", { rate: vatPercent })}</span>
          <span className="font-mono">
            {breakdown.vatAmount} {activeCurrency.symbol}
          </span>
        </div>
        <div className="pt-1.5 border-t border-outline-variant/20 flex justify-between font-black text-on-surface">
          <span>{t("checkout.totalLabel")}</span>
          <span className="font-mono text-primary text-sm">
            {breakdown.totalWithVat} {activeCurrency.symbol}
          </span>
        </div>
      </div>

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
