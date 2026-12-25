"use client";

import React from "react";
import { Lock } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { CurrencyFlagToggle } from "./CurrencyFlagToggle";

export interface CurrencyStatusTogglesProps {
  isActive: boolean;
  onActiveChange: (next: boolean) => void;
  isRateLocked: boolean;
  onRateLockedChange: (next: boolean) => void;
  isBaseCurrency: boolean;
  onBaseCurrencyChange: (next: boolean) => void;
  isBaseCurrencyLocked: boolean;
  isUsdPivot: boolean;
}

export function CurrencyStatusToggles({
  isActive,
  onActiveChange,
  isRateLocked,
  onRateLockedChange,
  isBaseCurrency,
  onBaseCurrencyChange,
  isBaseCurrencyLocked,
  isUsdPivot,
}: CurrencyStatusTogglesProps) {
  const { t } = useTranslation();
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
      <CurrencyFlagToggle
        label={t("admin.financials.currencies.currencyStatusLabel")}
        isOn={isActive} disabled={isBaseCurrency}
        onToggle={() => onActiveChange(!isActive)}
        onClassName="bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
        onLabel={t("admin.financials.currencies.active")}
        offLabel={t("admin.financials.currencies.disabled")}
      />
      <CurrencyFlagToggle
        label={<><Lock className="w-3 h-3 text-amber-400" />Lock</>}
        labelClassName="text-xs font-bold text-on-surface flex items-center gap-1"
        isOn={isRateLocked} disabled={isUsdPivot}
        onToggle={() => onRateLockedChange(!isRateLocked)}
        onClassName="bg-amber-500/15 text-amber-400 border border-amber-500/30"
        onLabel="ON" offLabel="OFF"
      />
      <CurrencyFlagToggle
        label={t("admin.financials.currencies.baseCurrencyLabel")}
        isOn={isBaseCurrency} disabled={!isActive || isBaseCurrencyLocked}
        onToggle={() => onBaseCurrencyChange(!isBaseCurrency)}
        onClassName="bg-primary/20 text-primary border border-primary/40"
        onLabel={t("admin.financials.currencies.isBaseBtn")}
        offLabel={t("admin.financials.currencies.setBaseBtn")}
      />
    </div>
  );
}
