"use client";

import React from "react";
import { AlertTriangle, Minus, Plus, Tag, Loader2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import type { NfcOrderQuote } from "../types/nfc-orders.types";

interface NfcOrderStepReviewProps {
  quantity: number;
  setQuantity: (q: number) => void;
  couponCode: string;
  setCouponCode: (v: string) => void;
  onApplyCoupon: () => void;
  quote: NfcOrderQuote | null;
  isQuoting: boolean;
}

export function NfcOrderStepReview({
  quantity,
  setQuantity,
  couponCode,
  setCouponCode,
  onApplyCoupon,
  quote,
  isQuoting,
}: NfcOrderStepReviewProps) {
  const { locale } = useTranslation();
  const l = (ar: string, en: string, fr: string) =>
    locale === "en" ? en : locale === "fr" ? fr : ar;

  const isProdNoGateway = quote && quote.liveGatewayAvailable === false;

  return (
    <div className="space-y-4">
      {isProdNoGateway && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2.5 text-xs text-amber-300">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            {l(
              "ملاحظة: لا توجد بوابة دفع حية مفعّلة حالياً في إعدادات النظام؛ سيتم التحقق من توفر الدفع عند إرسال الطلب.",
              "Note: No live payment gateway is currently enabled in system settings.",
              "Remarque : aucune passerelle de paiement active n'est configurée actuellement."
            )}
          </span>
        </div>
      )}

      <div className="p-3.5 rounded-xl bg-surface-container-high border border-outline-variant/25 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-on-surface">
            {l("الكمية المطلوبة", "Quantity", "Quantité")}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setQuantity(Math.max(1, quantity - 1))}
              className="w-7 h-7 rounded-lg border border-outline-variant/30 bg-surface-container flex items-center justify-center text-on-surface hover:border-primary cursor-pointer"
              aria-label="Decrease quantity"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="w-8 text-center font-mono font-bold text-sm text-on-surface">{quantity}</span>
            <button
              type="button"
              onClick={() => setQuantity(Math.min(50, quantity + 1))}
              className="w-7 h-7 rounded-lg border border-outline-variant/30 bg-surface-container flex items-center justify-center text-on-surface hover:border-primary cursor-pointer"
              aria-label="Increase quantity"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5 text-[10px]">
          <span className={`px-2 py-0.5 rounded-full font-bold ${quantity >= 5 && quantity < 10 ? "bg-primary/20 text-primary" : "bg-surface-container text-on-surface-variant"}`}>
            {l("5+ بطاقات: خصم 10%", "5+ cards: 10% off", "5+ cartes : -10%")}
          </span>
          <span className={`px-2 py-0.5 rounded-full font-bold ${quantity >= 10 ? "bg-primary/20 text-primary" : "bg-surface-container text-on-surface-variant"}`}>
            {l("10+ بطاقات: خصم 20%", "10+ cards: 20% off", "10+ cartes : -20%")}
          </span>
        </div>
      </div>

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
            placeholder="CODE10"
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
        {quote?.couponError && (
          <p className="text-[11px] text-rose-400 font-medium">{quote.couponError}</p>
        )}
        {quote?.couponCode && !quote.couponError && (
          <p className="text-[11px] text-emerald-400 font-medium">
            {l(
              `تم تطبيق الكود ${quote.couponCode} (خصم ${quote.couponDiscountPercent}%)`,
              `Applied ${quote.couponCode} (${quote.couponDiscountPercent}% off)`,
              `Code ${quote.couponCode} appliqué (-${quote.couponDiscountPercent}%)`
            )}
          </p>
        )}
      </div>

      {quote && (
        <div className="p-3.5 rounded-xl bg-surface-container-high border border-outline-variant/25 space-y-1.5 text-xs">
          <div className="flex justify-between text-on-surface-variant">
            <span>{l("سعر البطاقة الواحدة", "Unit price", "Prix unitaire")} ({quote.material})</span>
            <span className="font-mono">{quote.unitPrice} {quote.currency}</span>
          </div>
          <div className="flex justify-between text-on-surface-variant">
            <span>{l(`المجموع الفرعي (×${quote.quantity})`, `Subtotal (×${quote.quantity})`, `Sous-total (×${quote.quantity})`)}</span>
            <span className="font-mono">{quote.subtotal} {quote.currency}</span>
          </div>
          {quote.discountAmount > 0 && (
            <div className="flex justify-between text-emerald-400 font-semibold">
              <span>{l("إجمالي الخصم", "Total discount", "Remise totale")}</span>
              <span className="font-mono">-{quote.discountAmount} {quote.currency}</span>
            </div>
          )}
          <div className="flex justify-between text-on-surface-variant">
            <span>{l("الشحن التقديري", "Estimated shipping", "Livraison estimée")}</span>
            <span className="font-mono">{quote.shippingCost} {quote.currency}</span>
          </div>
          <div className="pt-2 border-t border-outline-variant/20 flex justify-between font-bold text-on-surface">
            <span>{l("الإجمالي", "Total", "Total")}</span>
            <span className="font-mono text-primary text-sm">{quote.totalAmount} {quote.currency}</span>
          </div>
        </div>
      )}
    </div>
  );
}
