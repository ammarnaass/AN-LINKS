"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import { DigitalProductItem, StoreGatewayOption } from "../types/bio.types";
import { BioStoreCategoryTabs } from "./BioStoreCategoryTabs";
import { BioStoreProductCard } from "./BioStoreProductCard";
import { ProductReviewsModal } from "./ProductReviewsModal";
import { useBioDigitalStore } from "../hooks/useBioDigitalStore";

interface BioDigitalStoreCardProps {
  username: string;
  products: DigitalProductItem[];
  storeGateways?: StoreGatewayOption[];
  accentColor?: string | null;
  isPreview?: boolean;
  styleMode?: "full" | "compact";
}

export function BioDigitalStoreCard({
  username,
  products,
  storeGateways,
  accentColor = "#4edea3",
  isPreview = false,
  styleMode = "full",
}: BioDigitalStoreCardProps) {
  const { t } = useTranslation();
  const s = useBioDigitalStore({ username, products, storeGateways, isPreview, t });

  if (!products || products.length === 0) return null;
  const effectiveAccent = accentColor || "#4edea3";
  const isCompact = styleMode === "compact";

  return (
    <div className={`w-full my-3 ${isCompact ? "space-y-1.5" : "space-y-2.5"}`}>
      {!isCompact && (
        <BioStoreCategoryTabs
          activeCategory={s.activeCategory}
          onCategoryChange={s.setActiveCategory}
          searchQuery={s.searchQuery}
          onSearchChange={s.setSearchQuery}
          showSearch={products.length >= 3}
          availableTypes={s.availableTypes}
          displayCurrency={s.displayCurrency}
          onCurrencyChange={s.setDisplayCurrency}
          accentColor={effectiveAccent}
        />
      )}

      {s.filteredProducts.length === 0 && (
        <p className="text-[11px] text-center text-on-surface-variant py-3">{t("bio.storeNoMatch")}</p>
      )}

      {s.filteredProducts.map((product) => (
        <BioStoreProductCard
          key={product.id}
          username={username}
          product={product}
          effectiveAccent={effectiveAccent}
          displayCurrency={s.displayCurrency}
          liveRates={s.liveRates}
          isBuying={s.activeProductId === product.id}
          itemReceipt={s.receipt?.productId === product.id ? s.receipt : null}
          storeGateways={storeGateways}
          gatewayCode={s.gatewayCode}
          onGatewayChange={s.setGatewayCode}
          buyerEmail={s.buyerEmail}
          onBuyerEmailChange={s.setBuyerEmail}
          buyerPhone={s.buyerPhone}
          onBuyerPhoneChange={s.setBuyerPhone}
          couponCode={s.couponCode}
          onCouponCodeChange={s.setCouponCode}
          onApplyCoupon={() => s.handleApplyCoupon(product.id)}
          couponDiscount={s.couponDiscount}
          couponMessage={s.couponMessage}
          includeOrderBump={s.includeOrderBump}
          onToggleOrderBump={s.setIncludeOrderBump}
          isProcessing={s.isProcessing}
          error={s.error}
          onOpenCheckout={s.openCheckoutForProduct}
          onReviewClick={s.setReviewProduct}
          onCheckoutSubmit={s.handleCheckout}
        />
      ))}

      <ProductReviewsModal username={username} productId={s.reviewProduct?.id || null} productTitle={s.reviewProduct?.title} onClose={() => s.setReviewProduct(null)} />
    </div>
  );
}
