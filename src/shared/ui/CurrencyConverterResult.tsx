"use client";

import React from "react";
import { Lock } from "lucide-react";
import type { ConverterCopy } from "./currency-converter.types";

interface CurrencyConverterResultProps {
  copy: ConverterCopy;
  formattedResult: string;
  previewRate: string;
  srcLabel: string;
  isRateLocked: boolean;
}

export function CurrencyConverterResult({
  copy,
  formattedResult,
  previewRate,
  srcLabel,
  isRateLocked,
}: CurrencyConverterResultProps) {
  return (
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
          {isRateLocked && <Lock className="w-3 h-3 text-amber-400" />}
          <span>{srcLabel}</span>
        </div>
      </div>
    </div>
  );
}
