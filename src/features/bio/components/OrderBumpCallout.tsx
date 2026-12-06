"use client";

import React from "react";
import { Sparkles, Check, Plus } from "lucide-react";
import { useTranslation } from "@/shared/i18n";

interface OrderBumpCalloutProps {
  headline: string;
  description?: string | null;
  bumpPrice: number;
  currency?: string;
  productTitle?: string;
  isSelected: boolean;
  onToggle: (selected: boolean) => void;
}

export function OrderBumpCallout({
  headline,
  description,
  bumpPrice,
  currency = "SAR",
  productTitle,
  isSelected,
  onToggle,
}: OrderBumpCalloutProps) {
  const { t } = useTranslation();

  return (
    <div
      onClick={() => onToggle(!isSelected)}
      className={`p-4 rounded-2xl border-2 transition-all cursor-pointer select-none space-y-2.5 ${
        isSelected
          ? "bg-amber-500/10 border-amber-500 shadow-md shadow-amber-500/10 dark:bg-amber-500/15"
          : "bg-surface-container border-dashed border-outline-variant/50 hover:border-amber-500/60 hover:bg-surface-container-high"
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-amber-500 text-amber-950 shadow-sm animate-pulse">
            <Sparkles className="w-3 h-3" />
            {t("bio.storeBumpBadge")}
          </span>
        </div>
        <div className="text-xs font-black text-amber-600 dark:text-amber-400">
          + {bumpPrice} {currency}
        </div>
      </div>

      <div className="flex items-start gap-3">
        <div
          className={`w-5 h-5 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 transition-all ${
            isSelected
              ? "bg-amber-500 border-amber-500 text-amber-950"
              : "border-outline-variant/60 bg-surface-container-low text-transparent"
          }`}
        >
          {isSelected ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : <Plus className="w-3 h-3 text-on-surface-variant/40" />}
        </div>

        <div className="space-y-1">
          <h5 className="text-xs font-bold text-on-surface leading-tight">
            {headline || productTitle || t("bio.storeBumpFallbackTitle")}
          </h5>
          {description && (
            <p className="text-[11px] text-on-surface-variant leading-relaxed">
              {description}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
