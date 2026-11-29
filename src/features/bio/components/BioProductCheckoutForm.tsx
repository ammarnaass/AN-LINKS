"use client";

import React from "react";
import { CreditCard, Loader2 } from "lucide-react";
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
  storeGateways?: StoreGatewayOption[];
  gatewayCode: string;
  onGatewayChange: (code: string) => void;
  buyerEmail: string;
  onBuyerEmailChange: (email: string) => void;
  buyerPhone: string;
  onBuyerPhoneChange: (phone: string) => void;
  includeOrderBump: boolean;
  onToggleOrderBump: (selected: boolean) => void;
  isProcessing: boolean;
  onSubmit: (e: React.FormEvent) => void;
}

export function BioProductCheckoutForm({
  product,
  effectivePrice,
  storeGateways,
  gatewayCode,
  onGatewayChange,
  buyerEmail,
  onBuyerEmailChange,
  buyerPhone,
  onBuyerPhoneChange,
  includeOrderBump,
  onToggleOrderBump,
  isProcessing,
  onSubmit,
}: BioProductCheckoutFormProps) {
  const sourceList = storeGateways && storeGateways.length > 0 ? storeGateways : DEFAULT_GATEWAYS;
  const availableGateways = sourceList.filter(
    (gw) => !gw.supportedCurrencies?.length || gw.supportedCurrencies.includes(product.currency)
  );
  const gatewaysToRender = availableGateways.length > 0 ? availableGateways : sourceList;

  const hasOrderBump = Boolean(product.isOrderBumpActive && product.orderBumpProductId);
  const bumpAmount = product.bumpPrice ?? 0;
  const totalAmount = includeOrderBump && hasOrderBump
    ? Math.round((effectivePrice + bumpAmount) * 100) / 100
    : effectivePrice;
  const isTip = product.productType === "TIP";

  return (
    <form onSubmit={onSubmit} className="space-y-3 pt-1">
      {hasOrderBump && (
        <OrderBumpCallout
          headline={product.bumpHeadline || "أضف العرض المكمل بسعر حصري"}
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
            className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
              gatewayCode === gw.code
                ? "bg-primary/15 border-primary text-on-surface"
                : "bg-surface-container-lowest/70 border-outline-variant/30 text-on-surface-variant"
            }`}
          >
            {gw.nameAr}
            {gw.isTestMode ? " (تجريبي)" : ""}
          </button>
        ))}
      </div>

      <div className="space-y-2">
        <input
          type="tel"
          dir="ltr"
          value={buyerPhone}
          onChange={(e) => onBuyerPhoneChange(e.target.value)}
          placeholder="رقم الجوال / واتساب (اختياري): 05XXXXXXXX"
          className="w-full bg-surface-container-lowest/85 border border-outline-variant/30 rounded-xl px-3 py-2 text-xs text-on-surface placeholder:text-outline focus:outline-none focus:border-primary"
        />
        <div className="flex gap-2">
          <input
            type="email"
            required
            value={buyerEmail}
            onChange={(e) => onBuyerEmailChange(e.target.value)}
            placeholder="أدخل بريدك لاستلام الإيصال والملف..."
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
              <span>{isTip ? "ادعم" : `ادفع ${totalAmount} ${product.currency}`}</span>
            )}
          </button>
        </div>
      </div>
    </form>
  );
}
