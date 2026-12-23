"use client";

import React from "react";
import { ShoppingBag } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import type { BioModuleCardStyle } from "@/shared/types/appearance-config.types";

interface PhoneStorePreviewCardProps {
  productsCount?: number;
  previewProducts?: Array<{ id: string; title: string; price: number; currency: string }>;
  storeStyle: BioModuleCardStyle;
  accentColor?: string | null;
  onFocus?: () => void;
}

export function PhoneStorePreviewCard({
  productsCount = 0,
  previewProducts = [],
  storeStyle,
  accentColor,
  onFocus,
}: PhoneStorePreviewCardProps) {
  const { locale, t } = useTranslation();
  const isSample = !productsCount || previewProducts.length === 0;
  const items = isSample
    ? [{ id: "sample-1", title: locale === "en" ? "Digital Resource Kit" : locale === "fr" ? "Kit numérique" : "حقيبة رقمية", price: 49, currency: "SAR" }]
    : previewProducts.slice(0, storeStyle === "compact" ? 1 : 2);
  const accent = accentColor || "#4edea3";

  return (
    <div
      onClick={onFocus}
      className={`w-full my-2 rounded-xl bg-surface-container-low/80 border border-outline-variant/25 cursor-pointer ${
        storeStyle === "compact" ? "p-2.5" : "p-3 space-y-2"
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <div className="flex items-center gap-1.5 text-[11px] font-bold text-on-surface">
          <ShoppingBag className="w-3 h-3" style={{ color: accent }} />
          <span>{t("appearance.phoneStoreTitle")}</span>
        </div>
        {isSample && (
          <span className="text-[9px] px-1.5 py-0.5 rounded bg-primary/15 text-primary font-semibold">
            {t("appearance.samplePreviewBadge")}
          </span>
        )}
      </div>
      <div className={storeStyle === "compact" ? "flex items-center justify-between gap-2" : "space-y-1.5"}>
        {items.map((p) => (
          <div
            key={p.id}
            className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-surface-container-low/80 border border-outline-variant/15 text-[11px] w-full"
          >
            <span className="font-semibold text-on-surface truncate">{p.title}</span>
            <span className="font-mono font-bold shrink-0" style={{ color: accent }}>
              {p.price} {p.currency}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
