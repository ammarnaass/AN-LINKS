"use client";

import React from "react";
import { Truck } from "lucide-react";
import type { Locale, TranslationParams } from "@/shared/i18n";

interface NfcOrderCtaButtonProps {
  fullWidth?: boolean;
  orderingPaused: boolean;
  locale: Locale;
  formattedBasePrice: string | null;
  t: (key: string, params?: TranslationParams) => string;
  onClick: () => void;
}

const PAUSED_LABELS: Record<string, string> = {
  en: "Physical Orders Paused",
  fr: "Commandes suspendues",
};

export function NfcOrderCtaButton({
  fullWidth = false,
  orderingPaused,
  locale,
  formattedBasePrice,
  t,
  onClick,
}: NfcOrderCtaButtonProps) {
  const label = orderingPaused
    ? (PAUSED_LABELS[locale] ?? "الطلبات متوقفة مؤقتاً")
    : formattedBasePrice
      ? t("dashboard.orderPhysicalCardWithPrice", { price: formattedBasePrice })
      : t("dashboard.orderPhysicalCard");

  return (
    <button
      type="button"
      disabled={orderingPaused}
      onClick={() => {
        if (!orderingPaused) onClick();
      }}
      className={`${fullWidth ? "w-full justify-center" : ""} px-4 py-2.5 rounded-xl bg-surface-container-high hover:bg-surface-container border border-outline-variant/30 text-on-surface font-bold text-xs flex items-center gap-2 shadow-sm transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed`}
    >
      <Truck className="w-4 h-4 text-primary" />
      <span>{label}</span>
    </button>
  );
}
