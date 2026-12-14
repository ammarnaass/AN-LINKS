"use client";

import React from "react";
import { Trash2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import type { CreatorCouponItem } from "../../types/settings.types";

export function CreatorCouponRow({
  coupon: c,
  onRequestDelete,
}: {
  coupon: CreatorCouponItem;
  onRequestDelete: (id: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center justify-between p-3 rounded-2xl bg-surface-container-lowest/60 border border-white/5 text-xs">
      <div className="flex items-center gap-2.5">
        <span className="px-2.5 py-0.5 rounded-lg bg-amber-500/15 text-amber-400 font-mono font-bold" dir="ltr">
          {c.code}
        </span>
        <span className="font-semibold text-on-surface">
          {t("settings.couponsDiscountLabel", {
            val: c.discountValue,
            unit: c.discountType === "PERCENT" ? "%" : t("settings.couponsCurrencyUnit"),
          })}
        </span>
        <span className="text-[11px] text-on-surface-variant">
          {t("settings.couponsUsedLabel", {
            used: c.usedCount,
            max: c.maxUses ? ` / ${c.maxUses}` : "",
          })}
        </span>
      </div>
      <button
        type="button"
        onClick={() => onRequestDelete(c.id)}
        className="p-1.5 rounded-lg text-on-surface-variant hover:text-error cursor-pointer"
        title={t("settings.couponsDeleteTitle")}
        aria-label={t("settings.couponsDeleteTitle")}
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
