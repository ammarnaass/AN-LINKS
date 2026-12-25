"use client";

import React from "react";
import { Info } from "lucide-react";

interface CurrencyConverterDisclaimerProps {
  text: string;
}

export function CurrencyConverterDisclaimer({ text }: CurrencyConverterDisclaimerProps) {
  return (
    <p className="text-[10px] text-on-surface-variant flex items-center gap-1.5">
      <Info className="w-3.5 h-3.5 text-sky-400 shrink-0" />
      <span>{text}</span>
    </p>
  );
}
