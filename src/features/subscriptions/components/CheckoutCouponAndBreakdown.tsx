"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";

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
