"use client";

import React, { useEffect, useState } from "react";
import { Truck, CheckCircle2, AlertCircle } from "lucide-react";
import { NfcCardStudio } from "@/features/nfc-card";
import { NfcOrderModal } from "@/features/nfc-card/components/NfcOrderModal";
import { NfcOrdersTrackerCard } from "@/features/nfc-card/components/NfcOrdersTrackerCard";

export default function DashboardNfcCardPage() {
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);
  const [cardId, setCardId] = useState<string | undefined>(undefined);
  const [baseCardPrice, setBaseCardPrice] = useState<number | null>(null);
  const [trackerKey, setTrackerKey] = useState(0);
  const [checkoutBanner, setCheckoutBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("order_paid")) {
        setCheckoutBanner({ type: "success", text: "تم تأكيد دفع طلب بطاقة NFC بنجاح وجارٍ تجهيز الطباعة." });
      } else if (params.get("order_cancelled")) {
        setCheckoutBanner({ type: "error", text: "تم إلغاء عملية الدفع الخاصة بطلب البطاقة الفيزيائية." });
      }
    }
    let active = true;
    Promise.all([
      fetch("/api/nfc-card").then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch("/api/nfc-card/orders").then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]).then(([cardRes, ordersRes]) => {
      if (!active) return;
      if (cardRes?.success && cardRes.card?.id) setCardId(cardRes.card.id);
      if (ordersRes?.success && typeof ordersRes.baseCardPrice === "number") {
        setBaseCardPrice(ordersRes.baseCardPrice);
      }
    });
    return () => {
      active = false;
    };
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

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-black text-on-surface">استوديو بطاقة NFC الذكية</h2>
          <p className="text-xs text-on-surface-variant mt-0.5">
            صمم بطاقتك التفاعلية واطلب نسختك الفيزيائية المطبوعة مع الشحن المحلي
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsOrderModalOpen(true)}
          className="px-4 py-2.5 rounded-xl bg-primary text-on-primary font-bold text-xs flex items-center gap-2 shadow-sm hover:brightness-105 transition cursor-pointer"
        >
          <Truck className="w-4 h-4" />
          <span>
            {baseCardPrice !== null
              ? `طلب بطاقة فيزيائية مطبوعة (${baseCardPrice} ر.س)`
              : "طلب بطاقة فيزيائية مطبوعة"}
          </span>
        </button>
      </div>

      <NfcCardStudio />

      <NfcOrdersTrackerCard key={trackerKey} />

      <NfcOrderModal
        isOpen={isOrderModalOpen}
        onClose={() => setIsOrderModalOpen(false)}
        cardId={cardId}
        baseCardPrice={baseCardPrice ?? undefined}
        onOrderSuccess={() => setTrackerKey((k) => k + 1)}
      />
    </div>
  );
}
