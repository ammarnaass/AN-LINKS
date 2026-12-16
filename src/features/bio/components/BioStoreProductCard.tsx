"use client";

import React from "react";
import { ShoppingBag, Heart, Star } from "lucide-react";
import { toIntlLocale, useTranslation } from "@/shared/i18n";
import { getAccentContrastTextClass } from "@/shared/i18n/utils/accent-contrast";
import { DigitalProductItem, StoreGatewayOption, StoreReceiptBannerItem } from "../types/bio.types";
import { BioGatedMediaCard } from "./BioGatedMediaCard";
import { BioProductCheckoutForm } from "./BioProductCheckoutForm";
import { BioStoreReceiptBanner } from "./BioStoreReceiptBanner";
import { FlashSaleCountdown } from "@/features/scarcity";
import { ScarcityBadge } from "@/features/scarcity";
import {
  buildGeoRatesFromConfigs,
  convertAndFormatPrice,
  resolveEffectiveProductPrice,
} from "@/features/scarcity";

interface BioStoreProductCardProps {
  username: string;
  product: DigitalProductItem;
  effectiveAccent: string;
  displayCurrency: string;
  liveRates?: ReturnType<typeof buildGeoRatesFromConfigs>;
  isBuying: boolean;
  itemReceipt: StoreReceiptBannerItem | null;
  storeGateways?: StoreGatewayOption[];
  gatewayCode: string;
  onGatewayChange: (code: string) => void;
  buyerEmail: string;
  onBuyerEmailChange: (v: string) => void;
  buyerPhone: string;
  onBuyerPhoneChange: (v: string) => void;
  couponCode: string;
  onCouponCodeChange: (v: string) => void;
  onApplyCoupon: () => void;
  couponDiscount: number;
  couponMessage: string | null;
  includeOrderBump: boolean;
  onToggleOrderBump: (v: boolean) => void;
  isProcessing: boolean;
  error: string | null;
  onOpenCheckout: (productId: string | null) => void;
  onReviewClick: (product: { id: string; title: string }) => void;
  onCheckoutSubmit: (e: React.FormEvent, product: DigitalProductItem) => void;
}

export function BioStoreProductCard({
  username,
  product,
  effectiveAccent,
  displayCurrency,
  liveRates,
  isBuying,
  itemReceipt,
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
  error,
  onOpenCheckout,
  onReviewClick,
  onCheckoutSubmit,
}: BioStoreProductCardProps) {
  const { locale, t } = useTranslation();
  const isTip = product.productType === "TIP";
  const isLockedMedia = product.productType === "LOCKED_MEDIA";
  const effectivePrice = resolveEffectiveProductPrice(product);
  const isFlashActive = effectivePrice < product.price && Boolean(product.flashSaleEndsAt);
  const discountPct = isFlashActive ? Math.round(((product.price - effectivePrice) / product.price) * 100) : undefined;
  const converted = convertAndFormatPrice(
    effectivePrice,
    product.currency,
    displayCurrency,
    liveRates,
    toIntlLocale(locale)
  );
  const isSoldOut = Boolean(product.stockLimit && product.salesCount >= product.stockLimit);

  if (isLockedMedia && !isBuying) {
    return <BioGatedMediaCard product={product} username={username} onOpenCheckout={() => onOpenCheckout(product.id)} />;
  }

  return (
    <div className="p-4 rounded-2xl border border-outline-variant/30 bg-surface-container/50 backdrop-blur-md shadow-lg space-y-3 text-start">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: `${effectiveAccent}20`, color: effectiveAccent }}>
            {isTip ? <Heart className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h4 className="text-xs font-bold text-on-surface truncate">{product.title}</h4>
              <ScarcityBadge stockLimit={product.stockLimit} salesCount={product.salesCount} isUrgent={isFlashActive} />
              {product.pppEnabled && (
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 text-[9px] font-bold">
                  {t("bio.storePppAvailable")}
                </span>
              )}
              {!isTip && (
                <button type="button" onClick={() => onReviewClick({ id: product.id, title: product.title })} className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-400 hover:underline cursor-pointer">
                  <Star className="w-3 h-3 fill-amber-400" /> {t("bio.storeReviewsBtn")}
                </button>
              )}
            </div>
            {product.description && <p className="text-[11px] text-on-surface-variant line-clamp-2">{product.description}</p>}
          </div>
        </div>

        <button
          type="button"
          disabled={isSoldOut}
          onClick={() => onOpenCheckout(isBuying ? null : product.id)}
          className={`px-3 py-1.5 rounded-xl text-[11px] font-bold ${getAccentContrastTextClass(effectiveAccent)} shrink-0 shadow-sm hover:brightness-110 disabled:opacity-50 transition cursor-pointer text-end`}
          style={{ backgroundColor: effectiveAccent }}
        >
          {isSoldOut ? t("bio.storeSoldOut") : effectivePrice === 0 ? t("bio.storeFreeBadge") : (
            <span className="flex flex-col items-end">
              <span>{converted.isEstimated ? `≈ ${converted.formattedText}` : `${effectivePrice} ${product.currency}`}</span>
              {isFlashActive && <span className="text-[9px] line-through opacity-75">{product.price} {product.currency}</span>}
            </span>
          )}
        </button>
      </div>

      {isFlashActive && product.flashSaleEndsAt && (
        <FlashSaleCountdown endsAt={String(product.flashSaleEndsAt)} discountPercent={discountPct} />
      )}

      {isBuying && (
        <BioProductCheckoutForm
          product={product}
          effectivePrice={effectivePrice}
          displayCurrency={displayCurrency}
          convertedPriceLabel={converted.isEstimated ? converted.formattedText : undefined}
          storeGateways={storeGateways}
          gatewayCode={gatewayCode}
          onGatewayChange={onGatewayChange}
          buyerEmail={buyerEmail}
          onBuyerEmailChange={onBuyerEmailChange}
          buyerPhone={buyerPhone}
          onBuyerPhoneChange={onBuyerPhoneChange}
          couponCode={couponCode}
          onCouponCodeChange={onCouponCodeChange}
          onApplyCoupon={onApplyCoupon}
          couponDiscount={couponDiscount}
          couponMessage={couponMessage}
          includeOrderBump={includeOrderBump}
          onToggleOrderBump={onToggleOrderBump}
          isProcessing={isProcessing}
          onSubmit={(e) => onCheckoutSubmit(e, product)}
        />
      )}

      {isBuying && error && <p className="text-[11px] text-error font-medium">{error}</p>}

      {itemReceipt && <BioStoreReceiptBanner receipt={itemReceipt} />}
    </div>
  );
}
