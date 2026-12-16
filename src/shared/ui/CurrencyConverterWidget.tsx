"use client";

import React, { useMemo, useState } from "react";
import { ArrowLeftRight, Info, Lock } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { convertMoney, formatMoney, formatRatePreview } from "@/shared/lib/money";
import { CONVERTER_LABELS, ConverterCurrencyOption, toConverterSpec } from "./currency-converter.helper";

export type { ConverterCurrencyOption };

export interface CurrencyConverterWidgetProps {
  currencies: ConverterCurrencyOption[];
  officialCurrency?: string;
  initialFromCurrency?: string;
  initialToCurrency?: string;
  initialAmount?: number;
  compact?: boolean;
  className?: string;
}

export function CurrencyConverterWidget({
  currencies,
  officialCurrency,
  initialFromCurrency,
  initialToCurrency,
  initialAmount = 100,
  compact = false,
  className = "",
}: CurrencyConverterWidgetProps) {
  const { locale, direction } = useTranslation();
  const copy = CONVERTER_LABELS[locale === "en" || locale === "fr" ? locale : "ar"];

  const activeSpecs = useMemo(() => {
    const inferredOfficial = (
      officialCurrency ||
      currencies.find((c) => ("isBaseCurrency" in c && c.isBaseCurrency) || ("isBase" in c && c.isBase))?.code ||
      "SAR"
    ).toUpperCase();
    return currencies
      .map((item) => toConverterSpec(item, inferredOfficial))
      .filter((s) => s.isActive);
  }, [currencies, officialCurrency]);

  const resolvedOfficial = useMemo(
    () =>
      (
        officialCurrency ||
        activeSpecs.find((s) => s.isBaseCurrency)?.code ||
        activeSpecs[0]?.code ||
        "SAR"
      ).toUpperCase(),
    [officialCurrency, activeSpecs]
  );

  const [amountInput, setAmountInput] = useState<string>(String(initialAmount));
  const [fromCode, setFromCode] = useState<string>(
    (initialFromCurrency || resolvedOfficial).toUpperCase()
  );
  const [toCode, setToCode] = useState<string>(() => {
    if (initialToCurrency) return initialToCurrency.toUpperCase();
    const alt = activeSpecs.find((s) => s.code !== (initialFromCurrency || resolvedOfficial));
    return alt?.code || (resolvedOfficial === "USD" ? "SAR" : "USD");
  });

  const effectiveFrom = activeSpecs.some((s) => s.code === fromCode)
    ? fromCode
    : activeSpecs[0]?.code || "SAR";
  const effectiveTo = activeSpecs.some((s) => s.code === toCode)
    ? toCode
    : activeSpecs.find((s) => s.code !== effectiveFrom)?.code || effectiveFrom;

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

  if (activeSpecs.length === 0) return null;

  const formattedResult = formatMoney(convertedAmount, toSpec || effectiveTo, locale);
  const previewRate = formatRatePreview(effectiveFrom, effectiveTo, activeSpecs, undefined, locale);
  const srcLabel =
    toSpec?.fxRateSource === "AUTO"
      ? copy.sourceAuto
      : toSpec?.fxRateSource === "MANUAL"
        ? copy.sourceManual
        : copy.sourceSeed;

  return (
    <div
      dir={direction}
      data-testid="currency-converter-widget"
      className={`rounded-2xl bg-surface-container-low border border-outline-variant/30 ${compact ? "p-4 space-y-3" : "p-5 space-y-4"} ${className}`}
    >
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h4 className="text-sm font-bold text-on-surface">{copy.title}</h4>
          <p className="text-[11px] text-on-surface-variant">{copy.subtitle}</p>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-primary/10 text-primary text-[10px] font-bold">
          {copy.officialTag}: <bdi>{resolvedOfficial}</bdi>
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
        <div className="sm:col-span-4 space-y-1">
          <label className="text-[11px] font-semibold text-on-surface-variant block">
            {copy.amountLabel}
          </label>
          <input
            type="number"
            min="0"
            step={fromSpec?.decimals === 3 ? "0.001" : fromSpec?.decimals === 0 ? "1" : "0.01"}
            dir="ltr"
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value)}
            aria-label={copy.amountLabel}
            className="w-full px-3 py-2 rounded-xl border border-outline-variant/30 bg-surface text-sm font-mono font-bold text-on-surface focus:outline-none focus:border-primary"
          />
        </div>

        <div className="sm:col-span-3 space-y-1">
          <label className="text-[11px] font-semibold text-on-surface-variant block">
            {copy.fromLabel}
          </label>
          <select
            value={effectiveFrom}
            onChange={(e) => setFromCode(e.target.value)}
            aria-label={copy.fromLabel}
            className="w-full px-3 py-2 rounded-xl border border-outline-variant/30 bg-surface text-xs font-bold text-on-surface focus:outline-none focus:border-primary"
          >
            {activeSpecs.map((spec) => (
              <option key={spec.code} value={spec.code}>
                {spec.code} — {locale === "ar" ? spec.nameAr : spec.nameEn || spec.code}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-1 flex justify-center">
          <button
            type="button"
            onClick={handleSwap}
            aria-label={copy.swapAria}
            title={copy.swapAria}
            className="p-2 rounded-xl border border-outline-variant/30 bg-surface-container hover:bg-surface-container-high text-primary transition cursor-pointer"
          >
            <ArrowLeftRight className="w-4 h-4" />
          </button>
        </div>

        <div className="sm:col-span-4 space-y-1">
          <label className="text-[11px] font-semibold text-on-surface-variant block">
            {copy.toLabel}
          </label>
          <select
            value={effectiveTo}
            onChange={(e) => setToCode(e.target.value)}
            aria-label={copy.toLabel}
            className="w-full px-3 py-2 rounded-xl border border-outline-variant/30 bg-surface text-xs font-bold text-on-surface focus:outline-none focus:border-primary"
          >
            {activeSpecs.map((spec) => (
              <option key={spec.code} value={spec.code}>
                {spec.code} — {locale === "ar" ? spec.nameAr : spec.nameEn || spec.code}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="p-3.5 rounded-xl bg-surface-container border border-outline-variant/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <span className="text-[11px] text-on-surface-variant block">{copy.resultLabel}</span>
          <div className="text-xl font-black text-primary font-mono" data-testid="converter-result">
            <bdi>{formattedResult}</bdi>
          </div>
        </div>
        <div className="flex flex-col sm:items-end gap-1 text-[11px] text-on-surface-variant font-mono">
          <bdi>{previewRate}</bdi>
          <div className="flex items-center gap-1.5">
            {toSpec?.isRateLocked && <Lock className="w-3 h-3 text-amber-400" />}
            <span>{srcLabel}</span>
          </div>
        </div>
      </div>

      <p className="text-[10px] text-on-surface-variant flex items-center gap-1.5">
        <Info className="w-3.5 h-3.5 text-sky-400 shrink-0" />
        <span>{copy.disclaimer}</span>
      </p>
    </div>
  );
}
