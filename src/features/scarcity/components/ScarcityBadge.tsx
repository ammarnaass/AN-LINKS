"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";

interface ScarcityBadgeProps {
  stockLimit?: number | null;
  salesCount?: number | null;
  isUrgent?: boolean;
  className?: string;
}

export function ScarcityBadge({
  stockLimit,
  salesCount = 0,
  isUrgent,
  className = "",
}: ScarcityBadgeProps) {
  const { t } = useTranslation();

  if (!stockLimit && !isUrgent) {
    return null;
  }

  const remaining = stockLimit ? Math.max(0, stockLimit - (salesCount || 0)) : null;

  if (remaining !== null && remaining === 0) {
    return (
      <span className={`inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-500 bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 rounded-full ${className}`}>
        {t("portals.scarcity.soldOut")}
      </span>
    );
  }

  if (remaining !== null && remaining <= 5) {
    return (
      <span className={`inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 px-2.5 py-0.5 rounded-full animate-pulse ${className}`}>
        <span>🔥</span>
        <span>{t("portals.scarcity.onlyLeft", { count: remaining })}</span>
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 px-2.5 py-0.5 rounded-full ${className}`}>
      <span>⚡</span>
      <span>{t("portals.scarcity.limitedTime")}</span>
    </span>
  );
}
