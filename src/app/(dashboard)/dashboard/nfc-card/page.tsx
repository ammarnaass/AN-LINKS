"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Truck, CheckCircle2, AlertCircle } from "lucide-react";
import {
  NfcCardStudio,
  NfcOrderModal,
  NfcOrdersTrackerCard,
  fetchNfcCardOrders,
  type NfcCardConfigDTO,
  type NfcCarrierOption,
  type NfcOrderDTO,
  type NfcShippingCountryOption,
} from "@/features/nfc-card";
import { useTranslation } from "@/shared/i18n";
import { useUserCurrency } from "@/shared/currency/UserCurrencyProvider";
import type { NfcProductConfig } from "@/shared/types/nfc-product-config.types";

export default function DashboardNfcCardPage() {
  const { locale, t } = useTranslation();
  const { activeCurrency, formatPrice } = useUserCurrency();
  const tRef = useRef(t);
  tRef.current = t;
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);
  const [loadedCard, setLoadedCard] = useState<NfcCardConfigDTO | null>(null);
  const [liveQrSvg, setLiveQrSvg] = useState<string>("");
  const [reorderTarget, setReorderTarget] = useState<NfcOrderDTO | null>(null);
  const [paidOrderId, setPaidOrderId] = useState<string | null>(null);
  const [cardId, setCardId] = useState<string | undefined>(undefined);
  const [isDirty, setIsDirty] = useState(false);
  const [baseCardPrice, setBaseCardPrice] = useState<number | null>(null);
  const [referenceCurrency, setReferenceCurrency] = useState<string>("SAR");
  const [productConfig, setProductConfig] = useState<NfcProductConfig | null>(null);
  const [carrierOptions, setCarrierOptions] = useState<NfcCarrierOption[]>([]);
  const [shippingCountries, setShippingCountries] = useState<NfcShippingCountryOption[]>([]);
  const [trackerKey, setTrackerKey] = useState(0);
  const [checkoutBanner, setCheckoutBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const saveCardRef = useRef<(() => Promise<boolean>) | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const paidId = params.get("order_paid");
      if (paidId) {
        setPaidOrderId(paidId);
        setCheckoutBanner({ type: "success", text: tRef.current("dashboard.nfcOrderPaid") });
        params.delete("order_paid");
        const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ""}`;
        window.history.replaceState({}, "", nextUrl);
        setTimeout(() => {
          document.getElementById(`nfc-order-${paidId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 400);
      } else if (params.get("order_cancelled")) {
        setCheckoutBanner({ type: "error", text: tRef.current("dashboard.nfcOrderCancelled") });
        params.delete("order_cancelled");
        const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ""}`;
        window.history.replaceState({}, "", nextUrl);
      }
    }

    let active = true;
    fetchNfcCardOrders()
      .catch(() => null)
      .then((res) => {
        const ordersRes = res?.ok ? res.data : null;
        if (!active || !ordersRes?.success) return;
        if (typeof ordersRes.baseCardPrice === "number") {
          setBaseCardPrice(ordersRes.baseCardPrice);
        }
        if (typeof ordersRes.referenceCurrency === "string" && ordersRes.referenceCurrency) {
          setReferenceCurrency(ordersRes.referenceCurrency);
        }
        if (ordersRes.productConfig) {
          setProductConfig(ordersRes.productConfig);
        }
        if (Array.isArray(ordersRes.carrierOptions)) {
          setCarrierOptions(ordersRes.carrierOptions as NfcCarrierOption[]);
        }
        if (Array.isArray(ordersRes.shippingCountries)) {
          setShippingCountries(ordersRes.shippingCountries);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const registerSaveHandler = useCallback((fn: () => Promise<boolean>) => {
    saveCardRef.current = fn;
  }, []);

  const handleCardLoaded = useCallback((loaded: NfcCardConfigDTO) => {
    setCardId(loaded.id);
    setLoadedCard(loaded);
  }, []);

  const formattedBasePrice =
    baseCardPrice !== null ? formatPrice(baseCardPrice, referenceCurrency, activeCurrency.code) : null;
  const orderingPaused = productConfig?.isOrderingEnabled === false;

  const orderCtaButton = (fullWidth = false) => (
    <button
      type="button"
      disabled={orderingPaused}
      onClick={() => {
        if (orderingPaused) return;
        setReorderTarget(null);
        setIsOrderModalOpen(true);
      }}
      className={`${fullWidth ? "w-full justify-center" : ""} px-4 py-2.5 rounded-xl bg-surface-container-high hover:bg-surface-container border border-outline-variant/30 text-on-surface font-bold text-xs flex items-center gap-2 shadow-sm transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed`}
    >
      <Truck className="w-4 h-4 text-primary" />
      <span>
        {orderingPaused
          ? (locale === "en" ? "Physical Orders Paused" : locale === "fr" ? "Commandes suspendues" : "الطلبات متوقفة مؤقتاً")
          : formattedBasePrice
            ? t("dashboard.orderPhysicalCardWithPrice", { price: formattedBasePrice })
            : t("dashboard.orderPhysicalCard")}
      </span>
    </button>
  );

  return (
    <div className="space-y-6">
      {checkoutBanner && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center gap-2 ${
            checkoutBanner.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
              : "bg-error/10 border-error/30 text-error"
          }`}
        >
          {checkoutBanner.type === "success" ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{checkoutBanner.text}</span>
        </div>
      )}

      <NfcCardStudio
        productConfig={productConfig}
        onCardLoaded={handleCardLoaded}
        onLiveQrChange={setLiveQrSvg}
        onDirtyChange={setIsDirty}
        registerSaveHandler={registerSaveHandler}
        headerActionSlot={orderCtaButton(false)}
        mobileBottomSlot={orderCtaButton(true)}
      />

      <NfcOrdersTrackerCard
        key={trackerKey}
        highlightOrderId={paidOrderId}
        onReorder={(order) => {
          setReorderTarget(order);
          setIsOrderModalOpen(true);
        }}
      />

      <NfcOrderModal
        isOpen={isOrderModalOpen}
        onClose={() => setIsOrderModalOpen(false)}
        card={loadedCard}
        liveQrSvg={liveQrSvg}
        cardId={cardId}
        productConfig={productConfig}
        carrierOptions={carrierOptions}
        shippingCountries={shippingCountries}
        initialReorder={reorderTarget}
        isDirty={isDirty}
        onSaveBeforeOrder={async () => (saveCardRef.current ? saveCardRef.current() : true)}
        onOrderSuccess={() => setTrackerKey((k) => k + 1)}
      />
    </div>
  );
}
