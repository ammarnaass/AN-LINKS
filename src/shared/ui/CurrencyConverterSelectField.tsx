"use client";

import React from "react";
import type { CurrencySpec } from "@/shared/lib/money";

interface CurrencyConverterSelectFieldProps {
  label: string;
  value: string;
  options: CurrencySpec[];
  locale: string;
  onChange: (value: string) => void;
}

export function CurrencyConverterSelectField({
  label,
  value,
  options,
  locale,
  onChange,
}: CurrencyConverterSelectFieldProps) {
  return (
    <>
      <label className="text-[11px] font-semibold text-on-surface-variant block">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        className="w-full px-3 py-2 rounded-xl border border-outline-variant/30 bg-surface text-xs font-bold text-on-surface focus:outline-none focus:border-primary"
      >
        {options.map((spec) => (
          <option key={spec.code} value={spec.code}>
            {spec.code} — {locale === "ar" ? spec.nameAr : spec.nameEn || spec.code}
          </option>
        ))}
      </select>
    </>
  );
}
