"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useTranslation } from "@/shared/i18n";
import { DigitalProductItem, StoreGatewayOption } from "../types/bio.types";
import { type StoreReceiptBannerItem } from "./BioStoreReceiptBanner";
import { BioStoreCategoryTabs } from "./BioStoreCategoryTabs";
import { BioStoreProductCard } from "./BioStoreProductCard";
import { ProductReviewsModal } from "./ProductReviewsModal";
import { filterStorefrontProducts, type StoreCategoryFilter } from "../utils/store-filter";
import { claimPendingStoreOrder, postStoreCheckoutRequest, validateStoreCouponRequest } from "../services/store-checkout.client";
import { buildGeoRatesFromConfigs } from "@/features/scarcity";
import { fetchPublicCurrencies } from "../services/bio.client";

interface BioDigitalStoreCardProps {
  username: string;
  products: DigitalProductItem[];
  storeGateways?: StoreGatewayOption[];
  accentColor?: string | null;
  isPreview?: boolean;
}

export function BioDigitalStoreCard({ username, products, storeGateways, accentColor = "#4edea3", isPreview = false }: BioDigitalStoreCardProps) {
  const { t } = useTranslation();
  const [activeProductId, setActiveProductId] = useState<string | null>(null);
  const [buyerEmail, setBuyerEmail] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [couponMessage, setCouponMessage] = useState<string | null>(null);
  const [gatewayCode, setGatewayCode] = useState(storeGateways?.[0]?.code || "mada");
  const [includeOrderBump, setIncludeOrderBump] = useState(false);
  const [displayCurrency, setDisplayCurrency] = useState("SAR");
  const [liveRates, setLiveRates] = useState<ReturnType<typeof buildGeoRatesFromConfigs> | undefined>(undefined);
  const [isProcessing, setIsProcessing] = useState(false);
  const [receipt, setReceipt] = useState<StoreReceiptBannerItem | null>(null);
  const [reviewProduct, setReviewProduct] = useState<{ id: string; title: string } | null>(null);
  const [activeCategory, setActiveCategory] = useState<StoreCategoryFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [error, setError] = useState<string | null>(null);

  const hasProducts = Boolean(products && products.length > 0);
  useEffect(() => {
    if (isPreview || !hasProducts) return;
    let active = true;
    fetchPublicCurrencies()
      .then(({ ok, data: json }) => {
        if (active && ok && json?.success && Array.isArray(json.currencies) && json.currencies.length > 0) {
          setLiveRates(buildGeoRatesFromConfigs(json.currencies));
        }
      })
      .catch(() => { });
    return () => {
      active = false;
    };
  }, [isPreview, hasProducts]);

  const availableTypes = useMemo(() => new Set(products.map((p) => p.productType)), [products]);
  const filteredProducts = useMemo(
    () => filterStorefrontProducts(products, { category: activeCategory, query: searchQuery }),
    [products, activeCategory, searchQuery]
  );

  useEffect(() => {
    if (isPreview || typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const ref = (sp.get("ref") || "").trim();
    if (sp.get("payment") !== "success" || !ref) return;
    void claimPendingStoreOrder(username, ref).then((d) => {
      if (d) setReceipt({ productId: d.productId, message: d.message, deliveryUrl: d.deliveryUrl, bumpItems: d.bumpItems });
    });
  }, [username, isPreview]);

  if (!products || products.length === 0) return null;
  const effectiveAccent = accentColor || "#4edea3";

  const openCheckoutForProduct = (productId: string | null) => {
    setError(null);
    setIncludeOrderBump(false);
    setCouponCode("");
    setCouponDiscount(0);
    setCouponMessage(null);
    if (productId && storeGateways && storeGateways.length > 0) {
      const target = products.find((p) => p.id === productId);
      if (target) {
        const compatible = storeGateways.filter(
          (gw) => !gw.supportedCurrencies?.length || gw.supportedCurrencies.includes(target.currency)
        );
        const usable = compatible.length > 0 ? compatible : storeGateways;
        if (!usable.some((gw) => gw.code === gatewayCode) && usable[0]?.code) {
          setGatewayCode(usable[0].code);
        }
      }
    }
    setActiveProductId(productId);
  };

  const handleApplyCoupon = async (productId: string) => {
    setError(null);
    setCouponMessage(null);
    if (!couponCode.trim()) return;
    const res = await validateStoreCouponRequest(username, productId, couponCode);
    if (!res.ok) {
      setCouponDiscount(0);
      setError(res.error || t("bio.storeCouponInvalid"));
      return;
    }
    setCouponDiscount(res.discountAmount);
    setCouponMessage(t("bio.storeCouponApplied", { code: res.code || couponCode, amount: res.discountAmount }));
  };

  const handleCheckout = async (e: React.FormEvent, product: DigitalProductItem) => {
    e.preventDefault();
    setError(null);
    if (isPreview) {
      setReceipt({ productId: product.id, message: t("bio.storePreviewSuccess") });
      setActiveProductId(null);
      return;
    }

    try {
      setIsProcessing(true);
      const { ok, data } = await postStoreCheckoutRequest({
        username,
        productId: product.id,
        buyerEmail,
        buyerPhone: buyerPhone.trim() || undefined,
        couponCode: couponDiscount > 0 ? couponCode.trim() : undefined,
        gatewayCode,
        includeOrderBump,
      });
      if (!ok) {
        setError(data.error || t("bio.storeCheckoutError"));
        return;
      }
      if (data.pending && data.checkoutUrl && typeof window !== "undefined") {
        if (data.claimRef) {
          window.sessionStorage.setItem(`anlinks_pending_order_${data.claimRef}`, buyerEmail);
        }
        window.location.href = data.checkoutUrl;
        return;
      }
      if (data.entitlementToken && typeof window !== "undefined") {
        window.localStorage.setItem(`anlinks_media_token_${product.id}`, data.entitlementToken);
        window.dispatchEvent(new CustomEvent("anlinks-media-unlocked", { detail: { productId: product.id } }));
      }
      setReceipt({ productId: product.id, message: data.message, deliveryUrl: data.deliveryUrl, bundleDeliverables: data.bundleDeliverables });
      setActiveProductId(null);
      setBuyerEmail("");
      setIncludeOrderBump(false);
    } catch {
      setError(t("bio.storeConnectError"));
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="w-full my-3 space-y-2.5">
      <BioStoreCategoryTabs
        activeCategory={activeCategory}
        onCategoryChange={setActiveCategory}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        showSearch={products.length >= 3}
        availableTypes={availableTypes}
        displayCurrency={displayCurrency}
        onCurrencyChange={setDisplayCurrency}
        accentColor={effectiveAccent}
      />

      {filteredProducts.length === 0 && (
        <p className="text-[11px] text-center text-on-surface-variant py-3">{t("bio.storeNoMatch")}</p>
      )}

      {filteredProducts.map((product) => (
        <BioStoreProductCard
          key={product.id}
          username={username}
          product={product}
          effectiveAccent={effectiveAccent}
          displayCurrency={displayCurrency}
          liveRates={liveRates}
          isBuying={activeProductId === product.id}
          itemReceipt={receipt?.productId === product.id ? receipt : null}
          storeGateways={storeGateways}
          gatewayCode={gatewayCode}
          onGatewayChange={setGatewayCode}
          buyerEmail={buyerEmail}
          onBuyerEmailChange={setBuyerEmail}
          buyerPhone={buyerPhone}
          onBuyerPhoneChange={setBuyerPhone}
          couponCode={couponCode}
          onCouponCodeChange={setCouponCode}
          onApplyCoupon={() => handleApplyCoupon(product.id)}
          couponDiscount={couponDiscount}
          couponMessage={couponMessage}
          includeOrderBump={includeOrderBump}
          onToggleOrderBump={setIncludeOrderBump}
          isProcessing={isProcessing}
          error={error}
          onOpenCheckout={openCheckoutForProduct}
          onReviewClick={setReviewProduct}
          onCheckoutSubmit={handleCheckout}
        />
      ))}

      <ProductReviewsModal username={username} productId={reviewProduct?.id || null} productTitle={reviewProduct?.title} onClose={() => setReviewProduct(null)} />
    </div>
  );
}
