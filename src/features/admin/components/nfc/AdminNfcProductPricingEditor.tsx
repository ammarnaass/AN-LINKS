"use client";

import React from "react";
import { Plus, Trash2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import type { NfcProductConfig } from "@/shared/types/nfc-product-config.types";

interface AdminNfcProductPricingEditorProps {
  config: NfcProductConfig;
  currencyList: string[];
  onChange: (next: NfcProductConfig) => void;
}

export function AdminNfcProductPricingEditor({
  config,
  currencyList,
  onChange,
}: AdminNfcProductPricingEditorProps) {
  const { t } = useTranslation();

  return (
    <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-3">
      <h4 className="text-xs font-bold text-on-surface">{t("admin.nfcProduct.pricingTitle")}</h4>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <label className="space-y-1 text-[11px] font-semibold text-on-surface-variant">
          <span>{t("admin.nfcProduct.referenceCurrency")}</span>
          <select
            value={config.referenceCurrency}
            onChange={(e) => onChange({ ...config, referenceCurrency: e.target.value })}
            className="w-full px-2.5 py-1.5 rounded-lg bg-surface-container-high border border-outline-variant/30 text-xs font-mono text-on-surface"
          >
            {currencyList.map((code) => (
              <option key={code} value={code}>{code}</option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-[11px] font-semibold text-on-surface-variant">
          <span>{t("admin.nfcProduct.baseCardPrice")}</span>
          <input
            type="number"
            min={1}
            max={50000}
            step="0.01"
            value={config.baseCardPrice}
            onChange={(e) => onChange({ ...config, baseCardPrice: Number(e.target.value) || 1 })}
            className="w-full px-2.5 py-1.5 rounded-lg bg-surface-container-high border border-outline-variant/30 text-xs font-mono text-on-surface"
          />
        </label>
        <label className="space-y-1 text-[11px] font-semibold text-on-surface-variant">
          <span>{t("admin.nfcProduct.minQuantity")}</span>
          <input
            type="number"
            min={1}
            max={500}
            value={config.minQuantity}
            onChange={(e) => onChange({ ...config, minQuantity: Math.max(1, Number(e.target.value) || 1) })}
            className="w-full px-2.5 py-1.5 rounded-lg bg-surface-container-high border border-outline-variant/30 text-xs font-mono text-on-surface"
          />
        </label>
        <label className="space-y-1 text-[11px] font-semibold text-on-surface-variant">
          <span>{t("admin.nfcProduct.maxQuantity")}</span>
          <input
            type="number"
            min={1}
            max={500}
            value={config.maxQuantity}
            onChange={(e) => onChange({ ...config, maxQuantity: Math.max(1, Number(e.target.value) || 1) })}
            className="w-full px-2.5 py-1.5 rounded-lg bg-surface-container-high border border-outline-variant/30 text-xs font-mono text-on-surface"
          />
        </label>
      </div>

      <div className="pt-2 border-t border-outline-variant/15 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-on-surface">{t("admin.nfcProduct.bulkTiersTitle")}</span>
          <button
            type="button"
            onClick={() => {
              const last = config.bulkTiers[config.bulkTiers.length - 1];
              const nextQty = last ? Math.min(config.maxQuantity, last.minQuantity + 5) : 5;
              const nextPct = last ? Math.min(90, last.discountPercent + 5) : 10;
              onChange({
                ...config,
                bulkTiers: [...config.bulkTiers, { minQuantity: nextQty, discountPercent: nextPct }],
              });
            }}
            className="px-2.5 py-1 rounded-lg bg-surface-container border border-outline-variant/30 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>{t("admin.nfcProduct.addTier")}</span>
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {config.bulkTiers.map((tier, idx) => (
            <div key={idx} className="flex items-center gap-1.5 p-2 rounded-xl bg-surface-container border border-outline-variant/25">
              <span className="text-[10px] text-on-surface-variant">{t("admin.nfcProduct.tierMinQty")}</span>
              <input
                type="number"
                min={2}
                max={config.maxQuantity}
                value={tier.minQuantity}
                onChange={(e) => {
                  const next = [...config.bulkTiers];
                  next[idx] = { ...tier, minQuantity: Number(e.target.value) || 2 };
                  onChange({ ...config, bulkTiers: next });
                }}
                className="w-14 px-1.5 py-1 rounded bg-surface-container-high border border-outline-variant/25 text-xs font-mono"
              />
              <span className="text-[10px] text-on-surface-variant">{t("admin.nfcProduct.tierDiscount")}</span>
              <input
                type="number"
                min={1}
                max={90}
                value={tier.discountPercent}
                onChange={(e) => {
                  const next = [...config.bulkTiers];
                  next[idx] = { ...tier, discountPercent: Number(e.target.value) || 1 };
                  onChange({ ...config, bulkTiers: next });
                }}
                className="w-14 px-1.5 py-1 rounded bg-surface-container-high border border-outline-variant/25 text-xs font-mono"
              />
              <button
                type="button"
                onClick={() => onChange({ ...config, bulkTiers: config.bulkTiers.filter((_, i) => i !== idx) })}
                className="p-1 text-error hover:bg-error/10 rounded cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
