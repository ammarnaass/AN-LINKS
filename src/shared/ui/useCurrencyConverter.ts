"use client";

import { useMemo, useState } from "react";
import { useTranslation } from "@/shared/i18n";
import { convertMoney } from "@/shared/lib/money";
import { CONVERTER_LABELS } from "./currency-converter.helper";
import type { ConverterCopy, CurrencyConverterWidgetProps } from "./currency-converter.types";
import {
  resolveActiveSpecs,
  resolveEffectiveCodes,
  resolveInitialToCode,
  resolveOfficialCurrency,
} from "./currency-converter.specs";

export function useCurrencyConverter({
  currencies,
  officialCurrency,
  initialFromCurrency,
  initialToCurrency,
  initialAmount = 100,
}: Pick<
  CurrencyConverterWidgetProps,
  "currencies" | "officialCurrency" | "initialFromCurrency" | "initialToCurrency" | "initialAmount"
>) {
  const { locale, direction } = useTranslation();
  const copy: ConverterCopy = CONVERTER_LABELS[locale === "en" || locale === "fr" ? locale : "ar"];

  const activeSpecs = useMemo(
    () => resolveActiveSpecs(currencies, officialCurrency),
    [currencies, officialCurrency]
  );
  const resolvedOfficial = useMemo(
    () => resolveOfficialCurrency(officialCurrency, activeSpecs),
    [officialCurrency, activeSpecs]
  );

  const [amountInput, setAmountInput] = useState<string>(String(initialAmount));
  const [fromCode, setFromCode] = useState<string>(
    (initialFromCurrency || resolvedOfficial).toUpperCase()
  );
  const [toCode, setToCode] = useState<string>(() =>
    resolveInitialToCode(initialToCurrency, initialFromCurrency, resolvedOfficial, activeSpecs)
  );

  const { effectiveFrom, effectiveTo } = resolveEffectiveCodes(fromCode, toCode, activeSpecs);
  const fromSpec = activeSpecs.find((s) => s.code === effectiveFrom);
  const toSpec = activeSpecs.find((s) => s.code === effectiveTo);
  const parsedAmount = Math.max(0, Number(amountInput) || 0);

  const convertedAmount = useMemo(
    () =>
      convertMoney({
        amount: parsedAmount,
        fromCurrency: effectiveFrom,
        toCurrency: effectiveTo,
        specs: activeSpecs,
      }),
    [parsedAmount, effectiveFrom, effectiveTo, activeSpecs]
  );

  const handleSwap = () => {
    setFromCode(effectiveTo);
    setToCode(effectiveFrom);
  };

  return {
    locale,
    direction,
    copy,
    activeSpecs,
    resolvedOfficial,
    amountInput,
    setAmountInput,
    setFromCode,
    setToCode,
    effectiveFrom,
    effectiveTo,
    fromSpec,
    toSpec,
    convertedAmount,
    handleSwap,
  };
}
