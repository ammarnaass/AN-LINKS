"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";

interface NfcOrderProgressStepsProps {
  step: 1 | 2;
}

export function NfcOrderProgressSteps({ step }: NfcOrderProgressStepsProps) {
  const { locale, t } = useTranslation();
  const l = (ar: string, en: string, fr: string) =>
    locale === "en" ? en : locale === "fr" ? fr : ar;

  return (
    <div className="grid grid-cols-2 gap-2 text-[11px] font-bold">
      <div className={`py-1.5 px-3 rounded-lg text-center border ${step === 1 ? "border-primary bg-primary/15 text-primary" : "border-outline-variant/20 bg-surface-container-high text-on-surface-variant"}`}>
        1. {l("المواصفات والكمية", "Specs & Quantity", "Specs et quantité")}
      </div>
      <div className={`py-1.5 px-3 rounded-lg text-center border ${step === 2 ? "border-primary bg-primary/15 text-primary" : "border-outline-variant/20 bg-surface-container-high text-on-surface-variant"}`}>
        2. {l("الشحن والدفع", "Shipping & Payment", "Livraison et paiement")}
      </div>
    </div>
  );
}
