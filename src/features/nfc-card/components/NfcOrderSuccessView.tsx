"use client";

import React from "react";
import { CheckCircle2 } from "lucide-react";
import { NfcCarrierOption, NfcOrderDTO } from "../types/nfc-orders.types";

interface NfcOrderSuccessViewProps {
  order: NfcOrderDTO;
  selectedCarrier: NfcCarrierOption;
  onClose: () => void;
}

/** Confirmation view shown after an NFC physical card order is placed. */
export function NfcOrderSuccessView({ order, selectedCarrier, onClose }: NfcOrderSuccessViewProps) {
  return (
    <div className="text-center py-6 space-y-4">
      <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 mx-auto flex items-center justify-center">
        <CheckCircle2 className="w-8 h-8" />
      </div>
      <h3 className="text-lg font-bold">تم تأكيد طلب بطاقتك بنجاح!</h3>
      <p className="text-xs text-on-surface-variant max-w-sm mx-auto">
        تم تثبيت لقطة التصميم لحظة الطلب وجاري تجهيز وطباعة بطاقتك الفيزيائية للتوصيل عبر {selectedCarrier.nameAr} إلى {order.city}.
      </p>
      <div className="p-3 bg-surface-container-high rounded-xl text-xs font-mono text-primary">
        رقم الطلب: {order.id}
      </div>
      <button
        onClick={onClose}
        type="button"
        className="w-full py-2.5 rounded-xl bg-primary text-on-primary font-bold text-xs cursor-pointer"
      >
        إغلاق ومتابعة التتبع
      </button>
    </div>
  );
}
