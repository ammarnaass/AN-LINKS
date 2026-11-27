"use client";

import React, { useState } from "react";
import { Truck } from "lucide-react";
import { NfcCardStudio } from "@/features/nfc-card";
import { NfcOrderModal } from "@/features/nfc-card/components/NfcOrderModal";
import { NfcOrdersTrackerCard } from "@/features/nfc-card/components/NfcOrdersTrackerCard";

export default function DashboardNfcCardPage() {
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);

  return (
    <div className="space-y-6">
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
          <span>طلب بطاقة فيزيائية مطبوعة (99 ر.س)</span>
        </button>
      </div>

      <NfcCardStudio />

      <NfcOrdersTrackerCard />

      <NfcOrderModal
        isOpen={isOrderModalOpen}
        onClose={() => setIsOrderModalOpen(false)}
      />
    </div>
  );
}
