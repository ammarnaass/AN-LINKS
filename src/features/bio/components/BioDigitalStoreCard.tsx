"use client";

import React, { useState, useEffect, useMemo } from "react";
import { ShoppingBag, Heart, Star } from "lucide-react";
import { DigitalProductItem, StoreGatewayOption } from "../types/bio.types";
import { BioGatedMediaCard } from "./BioGatedMediaCard";
import { BioProductCheckoutForm } from "./BioProductCheckoutForm";
import { BioStoreReceiptBanner, type StoreReceiptBannerItem } from "./BioStoreReceiptBanner";
import { BioStoreCategoryTabs } from "./BioStoreCategoryTabs";
import { ProductReviewsModal } from "./ProductReviewsModal";
import { filterStorefrontProducts, type StoreCategoryFilter } from "../utils/store-filter";
import { claimPendingStoreOrder, postStoreCheckoutRequest, validateStoreCouponRequest } from "../utils/store-checkout.client";
import { FlashSaleCountdown } from "@/features/scarcity/components/FlashSaleCountdown";
import { ScarcityBadge } from "@/features/scarcity/components/ScarcityBadge";
import {
  buildGeoRatesFromConfigs,
  convertAndFormatPrice,
  resolveEffectiveProductPrice,
} from "@/features/scarcity/server/geo-pricing.service";

interface BioDigitalStoreCardProps {
  username: string;
  products: DigitalProductItem[];
  storeGateways?: StoreGatewayOption[];
  accentColor?: string | null;
  isPreview?: boolean;
}

export function BioDigitalStoreCard({ username, products, storeGateways, accentColor = "#4edea3", isPreview = false }: BioDigitalStoreCardProps) {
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

  useEffect(() => {
    if (isPreview || !products || products.length === 0) return;
    let active = true;
    fetch("/api/currencies")
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (active && json?.success && Array.isArray(json.currencies) && json.currencies.length > 0) {
          setLiveRates(buildGeoRatesFromConfigs(json.currencies));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isPreview, products.length]);
  const [receipt, setReceipt] = useState<StoreReceiptBannerItem | null>(null);
  const [reviewProduct, setReviewProduct] = useState<{ id: string; title: string } | null>(null);
  const [activeCategory, setActiveCategory] = useState<StoreCategoryFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [error, setError] = useState<string | null>(null);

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
      setError(res.error || "كود الخصم غير صالح");
      return;
    }
    setCouponDiscount(res.discountAmount);
    setCouponMessage(`تم تطبيق الكود ${res.code}: خصم ${res.discountAmount}`);
  };

  const handleCheckout = async (e: React.FormEvent, product: DigitalProductItem) => {
    e.preventDefault();
    setError(null);
    if (isPreview) {
      setReceipt({ productId: product.id, message: "وضع المعاينة: تمت المحاكاة بنجاح!" });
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
        setError(data.error || "تعذر إتمام العملية");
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
      setError("حدث خطأ في الاتصال");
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
        <p className="text-[11px] text-center text-on-surface-variant py-3">لا توجد منتجات مطابقة لبحثك</p>
      )}

      {filteredProducts.map((product) => {
        const isTip = product.productType === "TIP";
        const isLockedMedia = product.productType === "LOCKED_MEDIA";
        const isBuying = activeProductId === product.id;
        const itemReceipt = receipt?.productId === product.id ? receipt : null;
        const effectivePrice = resolveEffectiveProductPrice(product);
        const isFlashActive = effectivePrice < product.price && Boolean(product.flashSaleEndsAt);
        const discountPct = isFlashActive ? Math.round(((product.price - effectivePrice) / product.price) * 100) : undefined;
        const converted = convertAndFormatPrice(effectivePrice, product.currency, displayCurrency, liveRates);
        const isSoldOut = Boolean(product.stockLimit && product.salesCount >= product.stockLimit);

        if (isLockedMedia && !isBuying) {
          return <BioGatedMediaCard key={product.id} product={product} username={username} onOpenCheckout={() => openCheckoutForProduct(product.id)} />;
        }

        return (
          <div key={product.id} className="p-4 rounded-2xl border border-outline-variant/30 bg-surface-container/50 backdrop-blur-md shadow-lg space-y-3 text-right">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: `${effectiveAccent}20`, color: effectiveAccent }}>
                  {isTip ? <Heart className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h4 className="text-xs font-bold text-on-surface truncate">{product.title}</h4>
                    <ScarcityBadge stockLimit={product.stockLimit} salesCount={product.salesCount} isUrgent={isFlashActive} />
                    {product.pppEnabled && <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 text-[9px] font-bold">PPP متاح</span>}
                    {!isTip && (
                      <button type="button" onClick={() => setReviewProduct({ id: product.id, title: product.title })} className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-400 hover:underline cursor-pointer">
                        <Star className="w-3 h-3 fill-amber-400" /> التقييمات
                      </button>
                    )}
                  </div>
                  {product.description && <p className="text-[11px] text-on-surface-variant line-clamp-2">{product.description}</p>}
                </div>
              </div>

              <button
                type="button"
                disabled={isSoldOut}
                onClick={() => openCheckoutForProduct(isBuying ? null : product.id)}
                className="px-3 py-1.5 rounded-xl text-[11px] font-bold text-slate-950 shrink-0 shadow-sm hover:brightness-110 disabled:opacity-50 transition cursor-pointer text-left"
                style={{ backgroundColor: effectiveAccent }}
              >
                {isSoldOut ? "نفدت الكمية" : effectivePrice === 0 ? "مجاني 🎁" : (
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
                onSubmit={(e) => handleCheckout(e, product)}
              />
            )}

            {isBuying && error && <p className="text-[11px] text-error font-medium">{error}</p>}

            {itemReceipt && <BioStoreReceiptBanner receipt={itemReceipt} />}
          </div>
        );
      })}

      <ProductReviewsModal username={username} productId={reviewProduct?.id || null} productTitle={reviewProduct?.title} onClose={() => setReviewProduct(null)} />
    </div>
  );
}
