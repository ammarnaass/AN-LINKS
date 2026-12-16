"use client";

import React from "react";
import { CreditCard, Loader2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { DigitalProductItem, StoreGatewayOption } from "../types/bio.types";
import { OrderBumpCallout } from "./OrderBumpCallout";

const DEFAULT_GATEWAYS: StoreGatewayOption[] = [
  { code: "mada", nameAr: "مدى", nameEn: "mada", isTestMode: true, supportedCurrencies: ["SAR"] },
  { code: "apple_pay", nameAr: "Apple Pay", nameEn: "Apple Pay", isTestMode: true, supportedCurrencies: ["SAR", "AED", "USD", "KWD"] },
  { code: "stc_pay", nameAr: "STC Pay", nameEn: "STC Pay", isTestMode: true, supportedCurrencies: ["SAR"] },
  { code: "tabby", nameAr: "تابي", nameEn: "Tabby", isTestMode: true, supportedCurrencies: ["SAR", "AED", "KWD"] },
  { code: "tamara", nameAr: "تمارا", nameEn: "Tamara", isTestMode: true, supportedCurrencies: ["SAR", "AED", "KWD"] },
  { code: "stripe", nameAr: "بطاقة ائتمانية", nameEn: "Stripe", isTestMode: true, supportedCurrencies: ["SAR", "AED", "USD", "KWD", "EUR"] },
];

interface BioProductCheckoutFormProps {
  product: DigitalProductItem;
  effectivePrice: number;
  displayCurrency?: string;
  convertedPriceLabel?: string;
  storeGateways?: StoreGatewayOption[];
  gatewayCode: string;
  onGatewayChange: (code: string) => void;
  buyerEmail: string;
  onBuyerEmailChange: (email: string) => void;
  buyerPhone: string;
  onBuyerPhoneChange: (phone: string) => void;
  couponCode: string;
  onCouponCodeChange: (code: string) => void;
  onApplyCoupon: () => void;
  couponDiscount: number;
  couponMessage?: string | null;
  includeOrderBump: boolean;
  onToggleOrderBump: (selected: boolean) => void;
  isProcessing: boolean;
  onSubmit: (e: React.FormEvent) => void;
}

export function BioProductCheckoutForm({
  product,
  effectivePrice,
  displayCurrency,
  convertedPriceLabel,
  storeGateways,
  gatewayCode,
  onGatewayChange,
  buyerEmail,
  onBuyerEmailChange,
  buyerPhone,
  onBuyerPhoneChange,
  couponCode,
  onCouponCodeChange,
  onApplyCoupon,
  couponDiscount,
  couponMessage,
  includeOrderBump,
  onToggleOrderBump,
  isProcessing,
  onSubmit,
}: BioProductCheckoutFormProps) {
  const { locale, t } = useTranslation();
  const sourceList = storeGateways && storeGateways.length > 0 ? storeGateways : DEFAULT_GATEWAYS;
  const availableGateways = sourceList.filter(
    (gw) => !gw.supportedCurrencies?.length || gw.supportedCurrencies.includes(product.currency)
  );
  const gatewaysToRender = availableGateways.length > 0 ? availableGateways : sourceList;

  const hasOrderBump = Boolean(product.isOrderBumpActive && product.orderBumpProductId);
  const bumpAmount = product.bumpPrice ?? 0;
  const discountedMain = Math.max(0, Math.round((effectivePrice - couponDiscount) * 100) / 100);
  const totalAmount = includeOrderBump && hasOrderBump
    ? Math.round((discountedMain + bumpAmount) * 100) / 100
    : discountedMain;
  const isTip = product.productType === "TIP";

  return (
    <form onSubmit={onSubmit} className="space-y-3 pt-1">
      {!isTip && (
        <div className="space-y-1">
          <div className="flex gap-1.5">
            <input
              type="text"
              dir="ltr"
              value={couponCode}
              onChange={(e) => onCouponCodeChange(e.target.value.toUpperCase())}
              placeholder={t("bio.storeCouponPlaceholder")}
              className="flex-1 bg-surface-container-lowest/85 border border-outline-variant/30 rounded-xl px-3 py-1.5 text-[11px] text-on-surface placeholder:text-outline"
            />
            <button
              type="button"
              onClick={onApplyCoupon}
              className="px-3 py-1.5 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/30 text-[11px] font-bold cursor-pointer"
            >
              {t("bio.storeCouponApply")}
            </button>
          </div>
          {couponMessage && <p className="text-[10px] text-emerald-400 font-semibold">{couponMessage}</p>}
        </div>
      )}
      {hasOrderBump && (
        <OrderBumpCallout
          headline={product.bumpHeadline || t("bio.storeDefaultBumpHeadline")}
          description={product.bumpDescription}
          bumpPrice={bumpAmount}
          currency={product.currency}
          productTitle={product.bumpProductTitle || undefined}
          isSelected={includeOrderBump}
          onToggle={onToggleOrderBump}
        />
      )}

      <div className="flex items-center gap-1.5 flex-wrap">
        <CreditCard className="w-3.5 h-3.5 text-primary shrink-0" />
        {gatewaysToRender.map((gw) => (
          <button
            key={gw.code}
            type="button"
            onClick={() => onGatewayChange(gw.code)}
            className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer ${gatewayCode === gw.code
              ? "bg-primary/15 border-primary text-on-surface"
              : "bg-surface-container-lowest/70 border-outline-variant/30 text-on-surface-variant"
              }`}
          >
            {locale === "ar" ? gw.nameAr : gw.nameEn || gw.nameAr}
            {gw.isTestMode ? ` ${t("bio.storeTestModeSuffix")}` : ""}
          </button>
        ))}
      </div>

      {displayCurrency && displayCurrency.toUpperCase() !== product.currency.toUpperCase() && (
        <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[10px] text-amber-300">
          {locale === "ar"
            ? `سيتم التحصيل النهائي عبر البوابة بعملة الطلب المعتمدة (${product.currency})${convertedPriceLabel ? ` — يعادل تقريباً ≈ ${convertedPriceLabel}` : ""}`
            : locale === "fr"
              ? `Le paiement final sera réglé en ${product.currency}${convertedPriceLabel ? ` (≈ ${convertedPriceLabel})` : ""}.`
              : `Final gateway charge settles in ${product.currency}${convertedPriceLabel ? ` (≈ ${convertedPriceLabel})` : ""}.`}
        </div>
      )}

      <div className="space-y-2">
        <input
          type="tel"
          dir="ltr"
          value={buyerPhone}
          onChange={(e) => onBuyerPhoneChange(e.target.value)}
          placeholder={t("bio.storePhonePlaceholder")}
          className="w-full bg-surface-container-lowest/85 border border-outline-variant/30 rounded-xl px-3 py-2 text-xs text-on-surface placeholder:text-outline focus:outline-none focus:border-primary"
        />
        <div className="flex gap-2">
          <input
            type="email"
            required
            value={buyerEmail}
            onChange={(e) => onBuyerEmailChange(e.target.value)}
            placeholder={t("bio.storeEmailPlaceholder")}
            className="flex-1 bg-surface-container-lowest/85 border border-outline-variant/30 rounded-xl px-3 py-2 text-xs text-on-surface placeholder:text-outline focus:outline-none focus:border-primary"
          />
          <button
            type="submit"
            disabled={isProcessing}
            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-primary text-on-primary flex items-center gap-1 shrink-0 cursor-pointer"
          >
            {isProcessing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <span>{isTip ? t("bio.storeSupportBtn") : t("bio.storePayBtn", { amount: totalAmount, currency: product.currency })}</span>
            )}
          </button>
        </div>
      </div>
    </form>
  );
}
