"use client";

import React from "react";

export interface CurrencyFlagToggleProps {
  label: React.ReactNode;
  labelClassName?: string;
  isOn: boolean;
  disabled?: boolean;
  onToggle: () => void;
  onClassName: string;
  onLabel: React.ReactNode;
  offLabel: React.ReactNode;
}

export function CurrencyFlagToggle({
  label,
  labelClassName = "text-xs font-bold text-on-surface",
  isOn,
  disabled,
  onToggle,
  onClassName,
  onLabel,
  offLabel,
}: CurrencyFlagToggleProps) {
  return (
    <div className="flex items-center justify-between p-2.5 rounded-xl bg-surface-container border border-outline-variant/20">
      <span className={labelClassName}>{label}</span>
      <button
        type="button"
        disabled={disabled}
        onClick={onToggle}
        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer disabled:opacity-50 ${isOn ? onClassName : "bg-surface-container-high text-on-surface-variant border border-outline-variant/30"}`}
      >
        {isOn ? onLabel : offLabel}
      </button>
    </div>
  );
}
