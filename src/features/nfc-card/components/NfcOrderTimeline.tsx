"use client";

import React from "react";
import { CheckCircle2 } from "lucide-react";

const TIMELINE_STEPS = ["PAID_PENDING_PRINT", "PRINTED", "IN_TRANSIT", "DELIVERED"] as const;

interface NfcOrderTimelineProps {
  status: string;
  locale: string;
}

/** 4-step fulfillment progress indicator for paid NFC card orders. */
export function NfcOrderTimeline({ status, locale }: NfcOrderTimelineProps) {
  const activeStepIdx = TIMELINE_STEPS.indexOf(status as (typeof TIMELINE_STEPS)[number]);
  if (activeStepIdx < 0) return null;

  const l = (ar: string, en: string, fr: string) =>
    locale === "en" ? en : locale === "fr" ? fr : ar;

  const stepLabels: Record<(typeof TIMELINE_STEPS)[number], string> = {
    PAID_PENDING_PRINT: l("تم الدفع", "Paid", "Payé"),
    PRINTED: l("مطبوعة ومبرمجة", "Printed", "Imprimée"),
    IN_TRANSIT: l("في الشحن", "Shipped", "Expédiée"),
    DELIVERED: l("تم التوصيل", "Delivered", "Livrée"),
  };

  return (
    <div className="grid grid-cols-4 gap-1.5 pt-1">
      {TIMELINE_STEPS.map((st, idx) => {
        const done = idx <= activeStepIdx;
        return (
          <div key={st} className="flex flex-col gap-1">
            <div className={`h-1 rounded-full transition-colors ${done ? "bg-primary" : "bg-outline-variant/30"}`} />
            <span className={`text-[10px] font-semibold flex items-center gap-0.5 ${done ? "text-primary" : "text-on-surface-variant/70"}`}>
              {done && <CheckCircle2 className="w-2.5 h-2.5 shrink-0" />}
              <span className="truncate">{stepLabels[st]}</span>
            </span>
          </div>
        );
      })}
    </div>
  );
}
