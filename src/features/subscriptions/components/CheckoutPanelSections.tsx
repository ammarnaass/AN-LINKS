"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";

const PAYMENT_GATEWAY_IDS = [
  { id: "mada", nameKey: "mada", badgeKey: "madaBadge", icon: "💳" },
  { id: "apple_pay", nameKey: "apple_pay", badgeKey: "apple_payBadge", icon: "🍏" },
  { id: "stc_pay", nameKey: "stc_pay", icon: "📱" },
  { id: "stripe", nameKey: "stripe", icon: "💳" },
  { id: "tamara", nameKey: "tamara", badgeKey: "tamaraBadge", icon: "✨" },
  { id: "tabby", nameKey: "tabby", badgeKey: "tabbyBadge", icon: "🛍️" },
] as const;

/** Billing cycle monthly/yearly switcher with annual savings badge. */
export function CheckoutBillingCycleToggle({
  isYearly,
  onSelectYearly,
  monthlySubtotal,
  yearlyMonthlyEquiv,
  currencySymbol,
}: {
  isYearly: boolean;
  onSelectYearly: (yearly: boolean) => void;
  monthlySubtotal: number;
  yearlyMonthlyEquiv: number;
  currencySymbol: string;
}) {
  const { t } = useTranslation();

  return (
    <div className="p-1 rounded-2xl bg-surface-container-high flex gap-1">
      <button
        type="button"
        onClick={() => onSelectYearly(false)}
        className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
          !isYearly ? "bg-surface text-primary shadow-sm" : "text-on-surface-variant hover:text-on-surface"
        }`}
      >
        {t("checkout.monthlyBtn")} ({monthlySubtotal} {currencySymbol})
      </button>
      <button
        type="button"
        onClick={() => onSelectYearly(true)}
        className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
          isYearly ? "bg-surface text-primary shadow-sm" : "text-on-surface-variant hover:text-on-surface"
        }`}
      >
        <span>
          {t("checkout.yearlyBtn")} ({yearlyMonthlyEquiv} {currencySymbol})
        </span>
        <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-primary/20 text-primary font-black">
          {t("checkout.saveBadge")}
        </span>
      </button>
    </div>
  );
}

/** Payment gateway grid selector for subscription checkout. */
export function CheckoutGatewayGrid({
  selectedGateway,
  onSelectGateway,
  gatewaysDict,
}: {
  selectedGateway: string;
  onSelectGateway: (id: (typeof PAYMENT_GATEWAY_IDS)[number]["id"]) => void;
  gatewaysDict: Record<string, string>;
}) {
  const { t } = useTranslation();

  return (
    <div className="space-y-1.5">
      <label className="text-xs font-bold text-on-surface block">{t("checkout.selectMethod")}</label>
      <div className="grid grid-cols-2 gap-2">
        {PAYMENT_GATEWAY_IDS.map((gw) => {
          const name = gatewaysDict[gw.nameKey];
          const badge = "badgeKey" in gw ? gatewaysDict[gw.badgeKey] : undefined;
          return (
            <button
              key={gw.id}
              type="button"
              onClick={() => onSelectGateway(gw.id)}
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
  );
}

/** Coupon code input and dynamic VAT/discount totals summary card. */
export function CheckoutCouponAndBreakdown({
  couponCode,
  onCouponChange,
  isValidatingCoupon,
  onValidateCoupon,
  couponStatusMsg,
  appliedCouponCode,
  breakdown,
  currencySymbol,
}: {
  couponCode: string;
  onCouponChange: (val: string) => void;
  isValidatingCoupon: boolean;
  onValidateCoupon: () => void;
  couponStatusMsg: string | null;
  appliedCouponCode?: string;
  breakdown: { subtotal: number; discountAmount: number; vatRate: number; vatAmount: number; totalWithVat: number };
  currencySymbol: string;
}) {
  const { t } = useTranslation();
  const vatPercent = Math.round(breakdown.vatRate * 100);

  return (
    <>
      <div className="space-y-1.5">
        <label className="text-xs font-bold text-on-surface block">{t("checkout.couponLabel")}</label>
        <div className="flex gap-2">
          <input
            type="text"
            placeholder={t("checkout.couponPlaceholder")}
            value={couponCode}
            onChange={(e) => onCouponChange(e.target.value)}
            className="flex-1 px-3.5 py-2 rounded-xl border border-outline-variant/30 bg-surface text-on-surface text-xs focus:outline-none focus:border-primary font-mono"
          />
          <button
            type="button"
            disabled={isValidatingCoupon || !couponCode.trim()}
            onClick={onValidateCoupon}
            className="px-4 py-2 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-xs font-bold text-primary border border-outline-variant/30 cursor-pointer disabled:opacity-50"
          >
            {isValidatingCoupon ? t("checkout.applying") : t("checkout.apply")}
          </button>
        </div>
        {couponStatusMsg && (
          <p className={`text-[11px] font-semibold ${appliedCouponCode ? "text-emerald-400" : "text-error"}`}>{couponStatusMsg}</p>
        )}
      </div>

      <div className="p-3.5 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-1.5 text-xs">
        <div className="flex justify-between text-on-surface-variant">
          <span>{t("checkout.subtotalLabel")}</span>
          <span className="font-mono">{breakdown.subtotal} {currencySymbol}</span>
        </div>
        {breakdown.discountAmount > 0 && (
          <div className="flex justify-between text-emerald-400">
            <span>{t("checkout.discountLabel", { code: appliedCouponCode || "" })}</span>
            <span className="font-mono">-{breakdown.discountAmount} {currencySymbol}</span>
          </div>
        )}
        <div className="flex justify-between text-on-surface-variant">
          <span>{t("checkout.vatLabel", { rate: vatPercent })}</span>
          <span className="font-mono">{breakdown.vatAmount} {currencySymbol}</span>
        </div>
        <div className="pt-1.5 border-t border-outline-variant/20 flex justify-between font-black text-on-surface">
          <span>{t("checkout.totalLabel")}</span>
          <span className="font-mono text-primary text-sm">{breakdown.totalWithVat} {currencySymbol}</span>
        </div>
      </div>
    </>
  );
}
