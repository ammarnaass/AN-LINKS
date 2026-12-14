"use client";

import React from "react";
import { Loader2, Plus } from "lucide-react";
import { useTranslation } from "@/shared/i18n";

export function CreatorCouponForm({
  code,
  onCodeChange,
  discountType,
  onDiscountTypeChange,
  discountValue,
  onDiscountValueChange,
  maxUses,
  onMaxUsesChange,
  saving,
  onSubmit,
}: {
  code: string;
  onCodeChange: (v: string) => void;
  discountType: "PERCENT" | "FIXED";
  onDiscountTypeChange: (v: "PERCENT" | "FIXED") => void;
  discountValue: string;
  onDiscountValueChange: (v: string) => void;
  maxUses: string;
  onMaxUsesChange: (v: string) => void;
  saving: boolean;
  onSubmit: (e: React.FormEvent) => void;
}) {
  const { t } = useTranslation();
  return (
    <form onSubmit={onSubmit} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
      <input
        type="text"
        required
        dir="ltr"
        value={code}
        onChange={(e) => onCodeChange(e.target.value.toUpperCase())}
        placeholder={t("settings.couponsCodePlaceholder")}
        className="px-3 py-2 rounded-xl bg-surface-container-lowest/80 border border-white/10 text-xs text-on-surface"
      />
      <select
        value={discountType}
        onChange={(e) => onDiscountTypeChange(e.target.value as "PERCENT" | "FIXED")}
        className="px-3 py-2 rounded-xl bg-surface-container-lowest/80 border border-white/10 text-xs text-on-surface"
      >
        <option value="PERCENT">{t("settings.couponsPercent")}</option>
        <option value="FIXED">{t("settings.couponsFixed")}</option>
      </select>
      <input
        type="number"
        required
        min="1"
        step="0.5"
        value={discountValue}
        onChange={(e) => onDiscountValueChange(e.target.value)}
        placeholder={t("settings.couponsValuePlaceholder")}
        className="px-3 py-2 rounded-xl bg-surface-container-lowest/80 border border-white/10 text-xs text-on-surface"
      />
      <div className="flex gap-2">
        <input
          type="number"
          min="1"
          value={maxUses}
          onChange={(e) => onMaxUsesChange(e.target.value)}
          placeholder={t("settings.couponsMaxPlaceholder")}
          className="w-24 px-2.5 py-2 rounded-xl bg-surface-container-lowest/80 border border-white/10 text-xs text-on-surface"
        />
        <button
          type="submit"
          disabled={saving}
          className="flex-1 px-3 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
        >
          {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
          <span>{t("settings.couponsAddBtn")}</span>
        </button>
      </div>
    </form>
  );
}
