"use client";

import type React from "react";
import { useEffect, useMemo, useState } from "react";
import { buildGeoRatesFromConfigs } from "@/features/scarcity";
import { useUserCurrency } from "@/shared/currency/UserCurrencyProvider";
import type { DigitalProductItem, StoreGatewayOption, StoreReceiptBannerItem } from "../types/bio.types";
import { filterStorefrontProducts, type StoreCategoryFilter } from "../utils/store-filter";
import { claimPendingStoreOrder, postStoreCheckoutRequest, validateStoreCouponRequest } from "../services/store-checkout.client";
import { fetchPublicCurrencies } from "../services/bio.client";
import { persistStoreCheckoutBrowserState, resolveProductGatewayCode } from "./bio-digital-store.helper";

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
  const { activeCurrency, currencies: globalCurrencies, isReady: isCurrencyReady, setCurrency: persistGlobalCurrency } =
    useUserCurrency();
  const [gatewayCode, setGatewayCode] = useState(storeGateways?.[0]?.code || "mada");
  const [includeOrderBump, setIncludeOrderBump] = useState(false);
  const [displayCurrency, setDisplayCurrencyState] = useState(activeCurrency.code);
  const [hasLocalCurrencyPick, setHasLocalCurrencyPick] = useState(false);
  const [liveRates, setLiveRates] = useState<ReturnType<typeof buildGeoRatesFromConfigs> | undefined>(undefined);

  useEffect(() => {
    if (isCurrencyReady && !hasLocalCurrencyPick) {
      setDisplayCurrencyState(activeCurrency.code);
    }
  }, [activeCurrency.code, isCurrencyReady, hasLocalCurrencyPick]);

  useEffect(() => {
    if (globalCurrencies.length > 0) {
      setLiveRates(
        buildGeoRatesFromConfigs(
          globalCurrencies.map((c) => ({
            code: c.code,
            symbol: c.symbol,
            nameAr: c.nameAr,
            exchangeRateToUSD: c.exchangeRateToUSD,
            decimals: c.decimals,
          }))
        )
      );
    }
  }, [globalCurrencies]);

  const setDisplayCurrency = (code: string) => {
    const normalized = code.trim().toUpperCase();
    setHasLocalCurrencyPick(true);
    setDisplayCurrencyState(normalized);
    void persistGlobalCurrency(normalized);
  };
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
          if (!hasLocalCurrencyPick && json.detectedCurrency) {
            setDisplayCurrencyState(json.detectedCurrency);
          }
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isPreview, hasProducts, hasLocalCurrencyPick]);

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
    const nextGateway = resolveProductGatewayCode(productId, products, storeGateways, gatewayCode);
    if (nextGateway) setGatewayCode(nextGateway);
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
        displayCurrency,
      });
      if (!ok) {
        setError(data.error || t("bio.storeCheckoutError"));
        return;
      }
      if (persistStoreCheckoutBrowserState({ ...data, buyerEmail, productId: product.id })) return;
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
