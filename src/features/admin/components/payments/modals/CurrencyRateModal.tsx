"use client";

import React from "react";
import { useEscapeKey } from "@/shared/ui";
import { getFontClass, useTranslation } from "@/shared/i18n";
import type { CurrencyRateModalProps } from "../../../types/currency-rate.types";
import { useCurrencyRateForm } from "../../../hooks/financials/useCurrencyRateForm";
import { CurrencyRateModalHeader } from "./currency-rate/CurrencyRateModalHeader";
import { CurrencyRateStatusBanner } from "./currency-rate/CurrencyRateStatusBanner";
import { CurrencyRateForm } from "./currency-rate/CurrencyRateForm";

export type { CurrencyRateModalProps } from "../../../types/currency-rate.types";

export function CurrencyRateModal({
  isOpen, currency, onClose, onSave, isSaving = false,
}: CurrencyRateModalProps) {
  const { locale, direction } = useTranslation();
  const form = useCurrencyRateForm({ currency, isOpen, onSave, onClose });

  useEscapeKey(isOpen && !isSaving, onClose);
  if (!isOpen || !currency) return null;

  const isUsdPivot = currency.code.toUpperCase() === "USD";
  const displayName = locale === "ar" ? currency.nameAr : (currency.nameEn || currency.code);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="currency-rate-modal-title"
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm ${getFontClass(locale)}`}
      dir={direction}
      onClick={(e) => { if (e.target === e.currentTarget && !isSaving) onClose(); }}
    >
      <div className="bg-surface-container-low rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-outline-variant/30 space-y-5 animate-in fade-in zoom-in duration-150">
        <CurrencyRateModalHeader
          displayName={displayName}
          code={currency.code}
          symbol={currency.symbol}
          onClose={onClose}
        />

        {form.statusMessage && <CurrencyRateStatusBanner statusMessage={form.statusMessage} />}

        <CurrencyRateForm form={form} currency={currency} isUsdPivot={isUsdPivot} isSaving={isSaving} onClose={onClose} />
      </div>
    </div>
  );
}
