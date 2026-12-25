"use client";

import React from "react";
import { useCurrencyConverter } from "./useCurrencyConverter";
import { buildConverterReadout } from "./currency-converter.readout";
import { CurrencyConverterHeader } from "./CurrencyConverterHeader";
import { CurrencyConverterInputs } from "./CurrencyConverterInputs";
import { CurrencyConverterResult } from "./CurrencyConverterResult";
import { CurrencyConverterDisclaimer } from "./CurrencyConverterDisclaimer";
import type { CurrencyConverterWidgetProps } from "./currency-converter.types";
import type { ConverterCurrencyOption } from "./currency-converter.helper";

export type { ConverterCurrencyOption, CurrencyConverterWidgetProps };

export function CurrencyConverterWidget({
  currencies,
  officialCurrency,
  initialFromCurrency,
  initialToCurrency,
  initialAmount = 100,
  compact = false,
  className = "",
}: CurrencyConverterWidgetProps) {
  const model = useCurrencyConverter({
    currencies,
    officialCurrency,
    initialFromCurrency,
    initialToCurrency,
    initialAmount,
  });

  if (model.activeSpecs.length === 0) return null;

  const { formattedResult, previewRate, srcLabel } = buildConverterReadout({
    convertedAmount: model.convertedAmount,
    effectiveFrom: model.effectiveFrom,
    effectiveTo: model.effectiveTo,
    activeSpecs: model.activeSpecs,
    toSpec: model.toSpec,
    locale: model.locale,
    copy: model.copy,
  });

  return (
    <div
      dir={model.direction}
      data-testid="currency-converter-widget"
      className={`rounded-2xl bg-surface-container-low border border-outline-variant/30 ${compact ? "p-4 space-y-3" : "p-5 space-y-4"} ${className}`}
    >
      <CurrencyConverterHeader copy={model.copy} resolvedOfficial={model.resolvedOfficial} />

      <CurrencyConverterInputs
        copy={model.copy}
        locale={model.locale}
        activeSpecs={model.activeSpecs}
        amountInput={model.amountInput}
        onAmountChange={model.setAmountInput}
        fromSpec={model.fromSpec}
        effectiveFrom={model.effectiveFrom}
        effectiveTo={model.effectiveTo}
        onFromChange={model.setFromCode}
        onToChange={model.setToCode}
        onSwap={model.handleSwap}
      />

      <CurrencyConverterResult
        copy={model.copy}
        formattedResult={formattedResult}
        previewRate={previewRate}
        srcLabel={srcLabel}
        isRateLocked={Boolean(model.toSpec?.isRateLocked)}
      />

      <CurrencyConverterDisclaimer text={model.copy.disclaimer} />
    </div>
  );
}
