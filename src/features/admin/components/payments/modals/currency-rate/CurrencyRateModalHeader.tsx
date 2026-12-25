"use client";

import React from "react";
import { X, Coins } from "lucide-react";
import { useTranslation } from "@/shared/i18n";

export interface CurrencyRateModalHeaderProps {
  displayName: string;
  code: string;
  symbol: string;
  onClose: () => void;
}

export function CurrencyRateModalHeader({
  displayName,
  code,
  symbol,
  onClose,
}: CurrencyRateModalHeaderProps) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center justify-between pb-4 border-b border-outline-variant/20">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
          <Coins className="w-5 h-5" />
        </div>
        <div>
          <h3 id="currency-rate-modal-title" className="font-bold text-on-surface text-base">
            {t("admin.financials.currencies.rateModalTitle").replace("{name}", displayName)}
          </h3>
          <p className="text-xs text-on-surface-variant font-mono">{code} ({symbol})</p>
        </div>
      </div>
      <button type="button" onClick={onClose} className="text-on-surface-variant hover:text-on-surface p-1.5 rounded-lg hover:bg-surface-container transition-colors cursor-pointer" aria-label={t("admin.shell.closeModal")}>
        <X className="w-5 h-5" />
      </button>
    </div>
  );
}
