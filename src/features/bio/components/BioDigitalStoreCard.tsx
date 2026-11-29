"use client";

import React, { useState, useEffect } from "react";
import { ShoppingBag, Heart, CheckCircle2, Download, Globe } from "lucide-react";
import { DigitalProductItem, StoreGatewayOption } from "../types/bio.types";
import { BioGatedMediaCard } from "./BioGatedMediaCard";
import { BioProductCheckoutForm } from "./BioProductCheckoutForm";
import { FlashSaleCountdown } from "@/features/scarcity/components/FlashSaleCountdown";
import { ScarcityBadge } from "@/features/scarcity/components/ScarcityBadge";
import {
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

interface StoreReceiptState {
  productId: string;
  message: string;
  deliveryUrl?: string | null;
  bumpItems?: { orderId: string; productTitle: string; deliveryUrl?: string | null }[];
}

export function BioDigitalStoreCard({
  username,
  products,
  storeGateways,
  accentColor = "#4edea3",
  isPreview = false,
}: BioDigitalStoreCardProps) {
  const [activeProductId, setActiveProductId] = useState<string | null>(null);
  const [buyerEmail, setBuyerEmail] = useState("");
  const [gatewayCode, setGatewayCode] = useState(storeGateways?.[0]?.code || "mada");
  const [includeOrderBump, setIncludeOrderBump] = useState(false);
  const [displayCurrency, setDisplayCurrency] = useState("SAR");
  const [isProcessing, setIsProcessing] = useState(false);
  const [receipt, setReceipt] = useState<StoreReceiptState | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isPreview || typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const ref = (sp.get("ref") || "").trim();
    if (sp.get("payment") !== "success" || !ref) return;

    const email = window.sessionStorage.getItem(`anlinks_pending_order_${ref}`) || "";
    fetch(`/api/bio/${encodeURIComponent(username)}/checkout/claim`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ref, kind: "order", email }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d?.success && !d.pending) {
          if (d.entitlementToken) {
            window.localStorage.setItem(`anlinks_media_token_${d.productId}`, d.entitlementToken);
            window.dispatchEvent(new CustomEvent("anlinks-media-unlocked", { detail: { productId: d.productId } }));
          }
          setReceipt({ productId: d.productId, message: d.message, deliveryUrl: d.deliveryUrl, bumpItems: d.bumpItems });
        }
      })
      .catch(() => {});
  }, [username, isPreview]);

  if (!products || products.length === 0) return null;
  const effectiveAccent = accentColor || "#4edea3";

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
      const res = await fetch(`/api/bio/${encodeURIComponent(username)}/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id, buyerEmail, gatewayCode, includeOrderBump }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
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
      setReceipt({ productId: product.id, message: data.message, deliveryUrl: data.deliveryUrl });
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
      <div className="flex items-center justify-between px-1 gap-2">
        <span className="text-xs font-bold text-on-surface flex items-center gap-1.5">
          <ShoppingBag className="w-3.5 h-3.5" style={{ color: effectiveAccent }} />
          <span>المتجر الرقمي والدعم المباشر</span>
        </span>
        <div className="flex items-center gap-1 text-[11px] bg-surface-container/60 border border-outline-variant/30 rounded-lg px-2 py-0.5">
          <Globe className="w-3 h-3 text-primary" />
          <select
            aria-label="عملة العرض"
            value={displayCurrency}
            onChange={(e) => setDisplayCurrency(e.target.value)}
            className="bg-transparent text-on-surface font-mono font-bold focus:outline-none cursor-pointer"
          >
            <option value="SAR">SAR</option>
            <option value="AED">AED</option>
            <option value="KWD">KWD</option>
            <option value="USD">USD</option>
          </select>
        </div>
      </div>

      {products.map((product) => {
        const isTip = product.productType === "TIP";
        const isLockedMedia = product.productType === "LOCKED_MEDIA";
        const isBuying = activeProductId === product.id;
        const itemReceipt = receipt?.productId === product.id ? receipt : null;
        const effectivePrice = resolveEffectiveProductPrice(product);
        const isFlashActive = effectivePrice < product.price && Boolean(product.flashSaleEndsAt);
        const discountPct = isFlashActive ? Math.round(((product.price - effectivePrice) / product.price) * 100) : undefined;
        const converted = convertAndFormatPrice(effectivePrice, product.currency, displayCurrency);
        const isSoldOut = Boolean(product.stockLimit && product.salesCount >= product.stockLimit);

        if (isLockedMedia && !isBuying) {
          return (
            <BioGatedMediaCard
              key={product.id}
              product={product}
              username={username}
              onOpenCheckout={() => {
                setError(null);
                setIncludeOrderBump(false);
                setActiveProductId(product.id);
              }}
            />
          );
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
                  </div>
                  {product.description && <p className="text-[11px] text-on-surface-variant line-clamp-2">{product.description}</p>}
                </div>
              </div>

              <button
                type="button"
                disabled={isSoldOut}
                onClick={() => {
                  setError(null);
                  setIncludeOrderBump(false);
                  setActiveProductId(isBuying ? null : product.id);
                }}
                className="px-3 py-1.5 rounded-xl text-[11px] font-bold text-slate-950 shrink-0 shadow-sm hover:brightness-110 disabled:opacity-50 transition cursor-pointer text-left"
                style={{ backgroundColor: effectiveAccent }}
              >
                {isSoldOut ? "نفدت الكمية" : (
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
                includeOrderBump={includeOrderBump}
                onToggleOrderBump={setIncludeOrderBump}
                isProcessing={isProcessing}
                onSubmit={(e) => handleCheckout(e, product)}
              />
            )}

            {isBuying && error && <p className="text-[11px] text-error font-medium">{error}</p>}

            {itemReceipt && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 text-xs space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 font-semibold"><CheckCircle2 className="w-4 h-4 shrink-0" /><span>{itemReceipt.message}</span></span>
                  {itemReceipt.deliveryUrl && (
                    <a href={itemReceipt.deliveryUrl} target="_blank" rel="noopener noreferrer" className="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 font-bold text-[11px] flex items-center gap-1 shrink-0">
                      <Download className="w-3 h-3" /><span>تحميل</span>
                    </a>
                  )}
                </div>
                {itemReceipt.bumpItems?.map((b) => b.deliveryUrl ? (
                  <div key={b.orderId} className="flex items-center justify-between gap-2 pt-1 border-t border-emerald-500/15">
                    <span className="text-[11px] font-semibold">عرض إضافي: {b.productTitle}</span>
                    <a href={b.deliveryUrl} target="_blank" rel="noopener noreferrer" className="px-2 py-0.5 rounded bg-amber-500 text-slate-950 font-bold text-[10px]">تحميل</a>
                  </div>
                ) : null)}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
