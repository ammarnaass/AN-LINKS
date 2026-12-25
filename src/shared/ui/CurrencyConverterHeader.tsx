"use client";

import React from "react";
import type { ConverterCopy } from "./currency-converter.types";

interface CurrencyConverterHeaderProps {
  copy: ConverterCopy;
  resolvedOfficial: string;
}

export function CurrencyConverterHeader({ copy, resolvedOfficial }: CurrencyConverterHeaderProps) {
  return (
    <div className="flex items-start justify-between gap-3 flex-wrap">
      <div>
        <h4 className="text-sm font-bold text-on-surface">{copy.title}</h4>
        <p className="text-[11px] text-on-surface-variant">{copy.subtitle}</p>
      </div>
      <span className="px-2.5 py-1 rounded-full bg-primary/10 text-primary text-[10px] font-bold">
        {copy.officialTag}: <bdi>{resolvedOfficial}</bdi>
      </span>
    </div>
  );
}
