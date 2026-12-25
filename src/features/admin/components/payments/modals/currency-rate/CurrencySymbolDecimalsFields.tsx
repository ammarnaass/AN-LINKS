"use client";

import React from "react";
import { AppInput } from "@/shared/ui";
import { useTranslation } from "@/shared/i18n";

export interface CurrencySymbolDecimalsFieldsProps {
  symbol: string;
  symbolEn: string;
  decimals: number;
  onSymbolChange: (value: string) => void;
  onSymbolEnChange: (value: string) => void;
  onDecimalsChange: (value: number) => void;
}

export function CurrencySymbolDecimalsFields({
  symbol,
  symbolEn,
  decimals,
  onSymbolChange,
  onSymbolEnChange,
  onDecimalsChange,
}: CurrencySymbolDecimalsFieldsProps) {
  const { t } = useTranslation();
  return (
    <div className="grid grid-cols-3 gap-3">
      <AppInput label={t("admin.financials.currencies.colSymbol")} value={symbol} onChange={(e) => onSymbolChange(e.target.value)} />
      <AppInput label="Symbol (EN)" value={symbolEn} onChange={(e) => onSymbolEnChange(e.target.value)} dir="ltr" />
      <div className="space-y-1">
        <label className="text-xs font-semibold text-on-surface block">ISO Decimals</label>
        <select
          value={decimals}
          onChange={(e) => onDecimalsChange(Number(e.target.value))}
          className="w-full px-3 py-2.5 rounded-xl border border-outline-variant/30 bg-surface text-xs font-mono text-on-surface"
        >
          <option value={0}>0 (JPY)</option>
          <option value={2}>2 (SAR/USD)</option>
          <option value={3}>3 (KWD/BHD)</option>
        </select>
      </div>
    </div>
  );
}
