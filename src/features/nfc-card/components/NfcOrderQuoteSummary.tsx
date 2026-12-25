"use client";

import React from "react";
import type { NfcOrderQuote } from "../types/nfc-orders.types";

interface NfcOrderQuoteSummaryProps {
  quote: NfcOrderQuote;
  displayMaterial: string;
  fmt: (amount: number, curr: string) => string;
  l: (ar: string, en: string, fr: string) => string;
}

/** Itemized price, discount, shipping, and total breakdown card for NFC card checkout. */
export function NfcOrderQuoteSummary({
  quote,
  displayMaterial,
  fmt,
  l,
}: NfcOrderQuoteSummaryProps) {
  return (
    <div className="p-3.5 rounded-xl bg-surface-container-high border border-outline-variant/25 space-y-1.5 text-xs">
      <div className="flex justify-between text-on-surface-variant">
        <span>{l("الخامة وسعر البطاقة:", "Material & unit:", "Matériau & unité :")} ({displayMaterial})</span>
        <span className="font-mono">{fmt(quote.unitPrice, quote.currency)}</span>
      </div>
      <div className="flex justify-between text-on-surface-variant">
        <span>{l(`المجموع الفرعي (×${quote.quantity}):`, `Subtotal (×${quote.quantity}):`, `Sous-total (×${quote.quantity}) :`)}</span>
        <span className="font-mono">{fmt(quote.subtotal, quote.currency)}</span>
      </div>
      {quote.discountAmount > 0 && (
        <div className="flex justify-between text-emerald-400 font-semibold">
          <span>
            {quote.appliedDiscountSource === "coupon"
              ? l(`خصم الكوبون (${quote.couponDiscountPercent}%):`, `Coupon (${quote.couponDiscountPercent}%):`, `Code (${quote.couponDiscountPercent}%) :`)
              : l(`خصم الكمية (${quote.bulkDiscountPercent}%):`, `Bulk (${quote.bulkDiscountPercent}%):`, `Volume (${quote.bulkDiscountPercent}%) :`)}
          </span>
          <span className="font-mono">-{fmt(quote.discountAmount, quote.currency)}</span>
        </div>
      )}
      <div className="flex justify-between text-on-surface-variant">
        <span>{l("الشحن التقديري:", "Estimated shipping:", "Livraison estimée :")}</span>
        <span className="font-mono">{fmt(quote.shippingCost, quote.currency)}</span>
      </div>
      <div className="pt-2 border-t border-outline-variant/20 flex justify-between font-bold text-on-surface">
        <span>{l("الإجمالي:", "Total:", "Total :")}</span>
        <span className="font-mono text-primary text-sm">{fmt(quote.totalAmount, quote.currency)}</span>
      </div>
    </div>
  );
}
