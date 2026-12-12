"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Truck, CheckCircle2, AlertCircle } from "lucide-react";
import { NfcCardStudio, fetchNfcCardOrders, NfcCarrierOption } from "@/features/nfc-card";
import { NfcOrderModal } from "@/features/nfc-card/components/NfcOrderModal";
import { NfcOrdersTrackerCard } from "@/features/nfc-card/components/NfcOrdersTrackerCard";
import { useTranslation } from "@/shared/i18n";

export default function DashboardNfcCardPage() {
  const { t } = useTranslation();
  const tRef = useRef(t);
  tRef.current = t;
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);
  const [cardId, setCardId] = useState<string | undefined>(undefined);
  const [isDirty, setIsDirty] = useState(false);
  const [baseCardPrice, setBaseCardPrice] = useState<number | null>(null);
  const [carrierOptions, setCarrierOptions] = useState<NfcCarrierOption[]>([]);
  const [shippingCountries, setShippingCountries] = useState<{ code: string; labelAr: string }[]>([]);
  const [trackerKey, setTrackerKey] = useState(0);
  const [checkoutBanner, setCheckoutBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const saveCardRef = useRef<(() => Promise<boolean>) | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("order_paid")) {
        setCheckoutBanner({ type: "success", text: tRef.current("dashboard.nfcOrderPaid") });
        params.delete("order_paid");
        const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ""}`;
        window.history.replaceState({}, "", nextUrl);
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
        if (Array.isArray(ordersRes.carrierOptions)) {
          setCarrierOptions(ordersRes.carrierOptions as NfcCarrierOption[]);
        }
        if (Array.isArray(ordersRes.shippingCountries)) {
          setShippingCountries(ordersRes.shippingCountries as unknown as { code: string; labelAr: string }[]);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const registerSaveHandler = useCallback((fn: () => Promise<boolean>) => {
    saveCardRef.current = fn;
  }, []);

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
        onCardLoaded={(loaded) => setCardId(loaded.id)}
        onDirtyChange={setIsDirty}
        registerSaveHandler={registerSaveHandler}
        headerActionSlot={
          <button
            type="button"
            onClick={() => setIsOrderModalOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-surface-container-high hover:bg-surface-container border border-outline-variant/30 text-on-surface font-bold text-xs flex items-center gap-2 shadow-sm transition cursor-pointer"
          >
            <Truck className="w-4 h-4 text-primary" />
            <span>
              {baseCardPrice !== null
                ? t("dashboard.orderPhysicalCardWithPrice", { price: baseCardPrice })
                : t("dashboard.orderPhysicalCard")}
            </span>
          </button>
        }
      />

      <NfcOrdersTrackerCard key={trackerKey} />

      <NfcOrderModal
        isOpen={isOrderModalOpen}
        onClose={() => setIsOrderModalOpen(false)}
        cardId={cardId}
        baseCardPrice={baseCardPrice ?? undefined}
        carrierOptions={carrierOptions}
        shippingCountries={shippingCountries}
        isDirty={isDirty}
        onSaveBeforeOrder={async () => (saveCardRef.current ? saveCardRef.current() : true)}
        onOrderSuccess={() => setTrackerKey((k) => k + 1)}
      />
    </div>
  );
}
