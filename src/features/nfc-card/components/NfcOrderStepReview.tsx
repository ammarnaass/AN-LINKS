"use client";

import React from "react";
import { AlertTriangle, Minus, Plus } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { useUserCurrency } from "@/shared/currency/UserCurrencyProvider";
import type { NfcProductConfig } from "@/shared/types/nfc-product-config.types";
import type { NfcCardConfigDTO } from "../types/nfc.types";
import type { NfcOrderQuote } from "../types/nfc-orders.types";
import { NfcOrderMiniPreview } from "./NfcOrderMiniPreview";
import { NfcOrderCouponBox } from "./NfcOrderCouponBox";
import { NfcOrderQuoteSummary } from "./NfcOrderQuoteSummary";

interface NfcOrderStepReviewProps {
  card?: NfcCardConfigDTO | null;
  productConfig?: NfcProductConfig | null;
  liveQrSvg?: string;
  quantity: number;
  setQuantity: (q: number) => void;
  couponCode: string;
  setCouponCode: (v: string) => void;
  onApplyCoupon: () => void;
  quote: NfcOrderQuote | null;
  quoteError?: string | null;
  isQuoting: boolean;
}

/** Order review step combining live preview, quantity tiers, coupon box, and quote breakdown. */
export function NfcOrderStepReview({
  card,
  productConfig,
  liveQrSvg,
  quantity,
  setQuantity,
  couponCode,
  setCouponCode,
  onApplyCoupon,
  quote,
  quoteError,
  isQuoting,
}: NfcOrderStepReviewProps) {
  const { locale, t } = useTranslation();
  const { formatPrice } = useUserCurrency();
  const l = (ar: string, en: string, fr: string) =>
    locale === "en" ? en : locale === "fr" ? fr : ar;

  const isProdNoGateway = quote && quote.liveGatewayAvailable === false;
  const fmt = (amount: number, curr: string) => formatPrice(amount, curr, curr);
  const materialKey = quote?.material || card?.material || "matte_black";
  const cfgMat = productConfig?.materials.find((m) => m.key === materialKey);
  const materialLabel = t(`nfcStudio.materials.${materialKey}`);
  const displayMaterial = cfgMat
    ? (locale === "ar" ? cfgMat.labelAr : locale === "fr" ? cfgMat.labelFr : cfgMat.labelEn)
    : materialLabel.startsWith("nfcStudio.") ? materialKey : materialLabel;
  const minQty = productConfig?.minQuantity ?? 1;
  const maxQty = productConfig?.maxQuantity ?? 50;
  const tiers = productConfig?.bulkTiers ?? [
    { minQuantity: 5, discountPercent: 10 },
    { minQuantity: 10, discountPercent: 20 },
  ];
  const activeTierMin = tiers.reduce((best, tier) => (quantity >= tier.minQuantity ? tier.minQuantity : best), 0);

  return (
    <div className="space-y-4">
      {card && <NfcOrderMiniPreview card={card} liveQrSvg={liveQrSvg} />}

      {isProdNoGateway && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2.5 text-xs text-amber-300">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            {l(
              "تنبيه: لا توجد بوابة دفع حية مفعّلة في إعدادات النظام حالياً. قد يُرفض الدفع الحي في الإنتاج حتى تفعيل بوابة دفع.",
              "Notice: No live payment gateway is currently enabled; production checkout requires an active payment gateway.",
              "Avis : aucune passerelle de paiement active n'est activée ; le paiement en production en nécessite une."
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
              disabled={quantity <= minQty}
              onClick={() => setQuantity(Math.max(minQty, quantity - 1))}
              className="w-7 h-7 rounded-lg border border-outline-variant/30 bg-surface-container flex items-center justify-center text-on-surface hover:border-primary cursor-pointer disabled:opacity-40"
              aria-label={l("إنقاص الكمية", "Decrease quantity", "Diminuer la quantité")}
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="w-8 text-center font-mono font-bold text-sm text-on-surface">{quantity}</span>
            <button
              type="button"
              disabled={quantity >= maxQty}
              onClick={() => setQuantity(Math.min(maxQty, quantity + 1))}
              className="w-7 h-7 rounded-lg border border-outline-variant/30 bg-surface-container flex items-center justify-center text-on-surface hover:border-primary cursor-pointer disabled:opacity-40"
              aria-label={l("زيادة الكمية", "Increase quantity", "Augmenter la quantité")}
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        {tiers.length > 0 && (
          <div className="flex flex-wrap gap-1.5 text-[10px]">
            {tiers.map((tier) => (
              <span
                key={tier.minQuantity}
                className={`px-2 py-0.5 rounded-full font-bold ${
                  activeTierMin === tier.minQuantity ? "bg-primary/20 text-primary" : "bg-surface-container text-on-surface-variant"
                }`}
              >
                {l(
                  `${tier.minQuantity}+ بطاقات: خصم ${tier.discountPercent}%`,
                  `${tier.minQuantity}+ cards: ${tier.discountPercent}% off`,
                  `${tier.minQuantity}+ cartes : -${tier.discountPercent}%`
                )}
              </span>
            ))}
          </div>
        )}
      </div>

      <NfcOrderCouponBox
        couponCode={couponCode}
        setCouponCode={setCouponCode}
        onApplyCoupon={onApplyCoupon}
        quote={quote}
        isQuoting={isQuoting}
        l={l}
      />

      {quoteError && (
        <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-[11px] text-rose-400 font-medium">
          {quoteError}
        </div>
      )}

      {quote && (
        <NfcOrderQuoteSummary quote={quote} displayMaterial={displayMaterial} fmt={fmt} l={l} />
      )}
    </div>
  );
}
