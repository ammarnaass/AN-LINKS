"use client";

import React from "react";
import { Loader2, Tag } from "lucide-react";
import type { NfcOrderQuote } from "../types/nfc-orders.types";

interface NfcOrderCouponBoxProps {
  couponCode: string;
  setCouponCode: (v: string) => void;
  onApplyCoupon: () => void;
  quote: NfcOrderQuote | null;
  isQuoting: boolean;
  l: (ar: string, en: string, fr: string) => string;
}

/** Optional promo code input and validation message for NFC card order review. */
export function NfcOrderCouponBox({
  couponCode,
  setCouponCode,
  onApplyCoupon,
  quote,
  isQuoting,
  l,
}: NfcOrderCouponBoxProps) {
  return (
    <div className="space-y-1.5">
      <label className="text-[11px] font-semibold text-on-surface-variant flex items-center gap-1">
        <Tag className="w-3.5 h-3.5 text-primary" />
        <span>{l("كود الخصم (اختياري)", "Discount Coupon (optional)", "Code promo (optionnel)")}</span>
      </label>
      <div className="flex gap-2">
        <input
          type="text"
          value={couponCode}
          onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              onApplyCoupon();
            }
          }}
          placeholder={l("أدخل كود الخصم", "Enter promo code", "Entrer le code")}
          className="flex-1 px-3 py-2 rounded-xl bg-surface-container-high border border-outline-variant/30 text-xs font-mono text-on-surface focus:outline-none focus:border-primary"
        />
        <button
          type="button"
          onClick={onApplyCoupon}
          disabled={isQuoting}
          className="px-4 py-2 rounded-xl bg-surface-container-highest border border-outline-variant/30 text-xs font-bold text-on-surface hover:border-primary cursor-pointer disabled:opacity-50"
        >
          {isQuoting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : l("تطبيق", "Apply", "Appliquer")}
        </button>
      </div>
      {quote?.couponError && <p className="text-[11px] text-rose-400 font-medium">{quote.couponError}</p>}
      {quote?.couponCode && !quote.couponError && (
        <p className="text-[11px] text-emerald-400 font-medium">
          {l(
            `تم التحقق من الكود ${quote.couponCode} (${quote.couponDiscountPercent}%)`,
            `Verified ${quote.couponCode} (${quote.couponDiscountPercent}%)`,
            `Code ${quote.couponCode} validé (${quote.couponDiscountPercent}%)`
          )}
        </p>
      )}
    </div>
  );
}
