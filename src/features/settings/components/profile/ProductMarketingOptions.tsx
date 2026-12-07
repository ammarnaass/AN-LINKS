"use client";

import React from "react";
import { Sparkles, Flame } from "lucide-react";
import { useTranslation } from "@/shared/i18n";

export interface MarketingFormState {
  isScarcityActive: boolean;
  flashSalePrice: string;
  flashSaleHours: string;
  stockLimit: string;
  isOrderBumpActive: boolean;
  orderBumpProductId: string;
  bumpPrice: string;
  bumpHeadline: string;
  pppEnabled: boolean;
}

interface ProductMarketingOptionsProps {
  state: MarketingFormState;
  onChange: (next: MarketingFormState) => void;
  existingProducts: { id: string; title: string; price: number; currency?: string }[];
}

export function ProductMarketingOptions({
  state,
  onChange,
  existingProducts,
}: ProductMarketingOptionsProps) {
  const { t } = useTranslation();

  return (
    <div className="sm:col-span-12 p-3 rounded-2xl bg-surface-container-lowest/70 border border-outline-variant/25 space-y-3 text-xs">
      <div className="flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 cursor-pointer font-bold text-on-surface">
          <input
            type="checkbox"
            checked={state.isScarcityActive}
            onChange={(e) => onChange({ ...state, isScarcityActive: e.target.checked })}
            className="rounded text-primary"
          />
          <Flame className="w-3.5 h-3.5 text-amber-500" />
          <span>{t("settings.optScarcity")}</span>
        </label>

        {existingProducts.length > 0 && (
          <label className="flex items-center gap-2 cursor-pointer font-bold text-on-surface">
            <input
              type="checkbox"
              checked={state.isOrderBumpActive}
              onChange={(e) => onChange({ ...state, isOrderBumpActive: e.target.checked })}
              className="rounded text-primary"
            />
            <Sparkles className="w-3.5 h-3.5 text-primary" />
            <span>{t("settings.optOrderBump")}</span>
          </label>
        )}

        <label className="flex items-center gap-2 cursor-pointer font-bold text-on-surface">
          <input
            type="checkbox"
            checked={state.pppEnabled}
            onChange={(e) => onChange({ ...state, pppEnabled: e.target.checked })}
            className="rounded text-primary"
          />
          <span>{t("settings.optPpp")}</span>
        </label>
      </div>

      {state.isScarcityActive && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
          <input
            type="number"
            min={1}
            step="0.01"
            placeholder={t("settings.optFlashPrice")}
            value={state.flashSalePrice}
            onChange={(e) => onChange({ ...state, flashSalePrice: e.target.value })}
            className="px-3 py-1.5 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface font-mono"
          />
          <input
            type="number"
            min={1}
            placeholder={t("settings.optFlashHours")}
            value={state.flashSaleHours}
            onChange={(e) => onChange({ ...state, flashSaleHours: e.target.value })}
            className="px-3 py-1.5 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface font-mono"
          />
          <input
            type="number"
            min={1}
            placeholder={t("settings.optStockLimit")}
            value={state.stockLimit}
            onChange={(e) => onChange({ ...state, stockLimit: e.target.value })}
            className="px-3 py-1.5 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface font-mono"
          />
        </div>
      )}

      {state.isOrderBumpActive && existingProducts.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
          <select
            value={state.orderBumpProductId}
            onChange={(e) => onChange({ ...state, orderBumpProductId: e.target.value })}
            className="px-3 py-1.5 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface"
          >
            <option value="">{t("settings.optBumpSelect")}</option>
            {existingProducts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title} ({p.price} {p.currency || "SAR"})
              </option>
            ))}
          </select>
          <input
            type="number"
            min={1}
            step="0.01"
            placeholder={t("settings.optBumpPrice")}
            value={state.bumpPrice}
            onChange={(e) => onChange({ ...state, bumpPrice: e.target.value })}
            className="px-3 py-1.5 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface font-mono"
          />
          <input
            type="text"
            placeholder={t("settings.optBumpHeadline")}
            value={state.bumpHeadline}
            onChange={(e) => onChange({ ...state, bumpHeadline: e.target.value })}
            className="px-3 py-1.5 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface"
          />
        </div>
      )}
    </div>
  );
}
