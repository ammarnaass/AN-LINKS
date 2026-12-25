"use client";

import React from "react";
import type { CurrencySpec } from "@/shared/lib/money";
import type { ConverterCopy } from "./currency-converter.types";
import { CurrencyConverterAmountField } from "./CurrencyConverterAmountField";
import { CurrencyConverterSelectField } from "./CurrencyConverterSelectField";
import { CurrencyConverterSwapButton } from "./CurrencyConverterSwapButton";

interface CurrencyConverterInputsProps {
  copy: ConverterCopy;
  locale: string;
  activeSpecs: CurrencySpec[];
  amountInput: string;
  onAmountChange: (value: string) => void;
  fromSpec: CurrencySpec | undefined;
  effectiveFrom: string;
  effectiveTo: string;
  onFromChange: (value: string) => void;
  onToChange: (value: string) => void;
  onSwap: () => void;
}

export function CurrencyConverterInputs({
  copy,
  locale,
  activeSpecs,
  amountInput,
  onAmountChange,
  fromSpec,
  effectiveFrom,
  effectiveTo,
  onFromChange,
  onToChange,
  onSwap,
}: CurrencyConverterInputsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
      <CurrencyConverterAmountField
        label={copy.amountLabel}
        value={amountInput}
        onChange={onAmountChange}
        decimals={fromSpec?.decimals}
      />

      <div className="sm:col-span-3 space-y-1">
        <CurrencyConverterSelectField
          label={copy.fromLabel}
          value={effectiveFrom}
          options={activeSpecs}
          locale={locale}
          onChange={onFromChange}
        />
      </div>

      <CurrencyConverterSwapButton ariaLabel={copy.swapAria} onSwap={onSwap} />

      <div className="sm:col-span-4 space-y-1">
        <CurrencyConverterSelectField
          label={copy.toLabel}
          value={effectiveTo}
          options={activeSpecs}
          locale={locale}
          onChange={onToChange}
        />
      </div>
    </div>
  );
}
