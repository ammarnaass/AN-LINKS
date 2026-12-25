"use client";

import React from "react";

interface CurrencyConverterAmountFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  decimals?: number;
}

export function CurrencyConverterAmountField({
  label,
  value,
  onChange,
  decimals,
}: CurrencyConverterAmountFieldProps) {
  return (
    <div className="sm:col-span-4 space-y-1">
      <label className="text-[11px] font-semibold text-on-surface-variant block">{label}</label>
      <input
        type="number"
        min="0"
        step={decimals === 3 ? "0.001" : decimals === 0 ? "1" : "0.01"}
        dir="ltr"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        className="w-full px-3 py-2 rounded-xl border border-outline-variant/30 bg-surface text-sm font-mono font-bold text-on-surface focus:outline-none focus:border-primary"
      />
    </div>
  );
}
