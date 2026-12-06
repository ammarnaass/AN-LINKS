"use client";

import React from "react";
import { Package } from "lucide-react";
import { useTranslation } from "@/shared/i18n";

interface BundleProductsSelectorProps {
  existingProducts: { id: string; title: string; productType: string }[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
}

export function BundleProductsSelector({
  existingProducts,
  selectedIds,
  onChange,
}: BundleProductsSelectorProps) {
  const { t } = useTranslation();
  const candidates = existingProducts.filter((p) => p.productType !== "BUNDLE" && p.productType !== "TIP");
  if (candidates.length === 0) {
    return (
      <p className="sm:col-span-12 text-[11px] text-amber-400">
        {t("settings.bundleEmptyHint")}
      </p>
    );
  }

  const toggleId = (id: string) => {
    onChange(selectedIds.includes(id) ? selectedIds.filter((x) => x !== id) : [...selectedIds, id]);
  };

  return (
    <div className="sm:col-span-12 p-3 rounded-2xl bg-surface-container-lowest/70 border border-outline-variant/25 space-y-2">
      <span className="text-[11px] font-bold text-on-surface flex items-center gap-1.5">
        <Package className="w-3.5 h-3.5 text-primary" />
        <span>{t("settings.bundleSelectLabel")}</span>
      </span>
      <div className="flex flex-wrap gap-2">
        {candidates.map((p) => {
          const checked = selectedIds.includes(p.id);
          return (
            <label
              key={p.id}
              className={`px-2.5 py-1 rounded-xl border text-[11px] cursor-pointer flex items-center gap-1.5 transition ${
                checked ? "bg-primary/15 border-primary text-primary font-bold" : "bg-surface-container border-outline-variant/30 text-on-surface-variant"
              }`}
            >
              <input type="checkbox" checked={checked} onChange={() => toggleId(p.id)} className="rounded text-primary" />
              <span>{p.title}</span>
            </label>
          );
        })}
      </div>
    </div>
  );
}
