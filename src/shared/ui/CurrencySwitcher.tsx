"use client";

import React from "react";
import { Coins } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { resolveCurrencySymbol } from "@/shared/lib/money";
import { useUserCurrency } from "@/shared/currency/UserCurrencyProvider";

export interface CurrencySwitcherProps {
  variant?: "default" | "minimal";
  className?: string;
}

/** Compact global currency selector wired to UserCurrencyProvider. */
export function CurrencySwitcher({
  variant = "default",
  className = "",
}: CurrencySwitcherProps) {
  const { locale } = useTranslation();
  const { activeCurrency, currencies, setCurrency } = useUserCurrency();

  if (currencies.length <= 1) return null;

  return (
    <label
      className={`inline-flex items-center gap-1.5 rounded-xl bg-surface-container-high/80 hover:bg-surface-container border border-outline-variant/25 px-2.5 py-1.5 text-xs font-bold text-on-surface transition cursor-pointer ${className}`}
      title={locale === "ar" ? "تغيير العملة المعروضة" : locale === "fr" ? "Changer de devise" : "Switch display currency"}
    >
      <Coins className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
      <select
        aria-label={locale === "ar" ? "العملة" : locale === "fr" ? "Devise" : "Currency"}
        value={activeCurrency.code}
        onChange={(e) => void setCurrency(e.target.value)}
        className="bg-transparent text-xs font-bold text-on-surface focus:outline-none cursor-pointer pe-1"
      >
        {currencies.map((c) => {
          const sym = resolveCurrencySymbol(c, locale);
          const label = variant === "minimal" ? `${c.code} (${sym})` : `${c.code} · ${sym}`;
          return (
            <option key={c.code} value={c.code} className="bg-surface-container text-on-surface">
              {label}
            </option>
          );
        })}
      </select>
    </label>
  );
}
