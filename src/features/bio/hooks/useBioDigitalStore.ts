"use client";

import type React from "react";
import { useEffect, useMemo, useState } from "react";
import { buildGeoRatesFromConfigs } from "@/features/scarcity";
import type { DigitalProductItem, StoreGatewayOption } from "../types/bio.types";
import type { StoreReceiptBannerItem } from "../components/BioStoreReceiptBanner";
import { filterStorefrontProducts, type StoreCategoryFilter } from "../utils/store-filter";
import { claimPendingStoreOrder, postStoreCheckoutRequest, validateStoreCouponRequest } from "../services/store-checkout.client";
import { fetchPublicCurrencies } from "../services/bio.client";

/** Manage bio storefront filters, live currencies, pending order recovery, coupon & checkout flow. */
export function useBioDigitalStore(params: {
  username: string;
  products: DigitalProductItem[];
  storeGateways?: StoreGatewayOption[];
  isPreview: boolean;
  t: (key: string, vars?: Record<string, string | number>) => string;
}) {
  const { username, products, storeGateways, isPreview, t } = params;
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
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isPreview, hasProducts]);

  useEffect(() => {
    if (isPreview || typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const ref = (sp.get("ref") || "").trim();
    if (sp.get("payment") !== "success" || !ref) return;
    void claimPendingStoreOrder(username, ref).then((d) => {
      if (d) setReceipt({ productId: d.productId, message: d.message, deliveryUrl: d.deliveryUrl, bumpItems: d.bumpItems });
    });
  }, [username, isPreview]);

  const availableTypes = useMemo(() => new Set(products.map((p) => p.productType)), [products]);
  const filteredProducts = useMemo(
    () => filterStorefrontProducts(products, { category: activeCategory, query: searchQuery }),
    [products, activeCategory, searchQuery]
  );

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
        if (data.claimRef) window.sessionStorage.setItem(`anlinks_pending_order_${data.claimRef}`, buyerEmail);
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

  return {
    activeProductId, buyerEmail, setBuyerEmail, buyerPhone, setBuyerPhone, couponCode, setCouponCode,
    couponDiscount, couponMessage, gatewayCode, setGatewayCode, includeOrderBump, setIncludeOrderBump,
    displayCurrency, setDisplayCurrency, liveRates, isProcessing, receipt, reviewProduct, setReviewProduct,
    activeCategory, setActiveCategory, searchQuery, setSearchQuery, error, availableTypes, filteredProducts,
    openCheckoutForProduct, handleApplyCoupon, handleCheckout,
  };
}
