"use client";

import React from "react";
import { ArrowLeftRight } from "lucide-react";

interface CurrencyConverterSwapButtonProps {
  ariaLabel: string;
  onSwap: () => void;
}

export function CurrencyConverterSwapButton({ ariaLabel, onSwap }: CurrencyConverterSwapButtonProps) {
  return (
    <div className="sm:col-span-1 flex justify-center">
      <button
        type="button"
        onClick={onSwap}
        aria-label={ariaLabel}
        title={ariaLabel}
        className="p-2 rounded-xl border border-outline-variant/30 bg-surface-container hover:bg-surface-container-high text-primary transition cursor-pointer"
      >
        <ArrowLeftRight className="w-4 h-4" />
      </button>
    </div>
  );
}
