"use client";

import React from "react";

interface FrameChoiceGroupProps<T extends string> {
  label: string;
  options: readonly T[];
  value: T;
  gridClass: string;
  getLabel: (option: T) => string;
  onSelect: (option: T) => void;
}

export function FrameChoiceGroup<T extends string>({
  label,
  options,
  value,
  gridClass,
  getLabel,
  onSelect,
}: FrameChoiceGroupProps<T>) {
  return (
    <div className="space-y-1.5">
      <span className="text-xs font-semibold text-on-surface-variant block">{label}</span>
      <div className={`grid ${gridClass} gap-1.5`}>
        {options.map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => onSelect(option)}
            className={`py-1.5 rounded-lg border text-[11px] font-bold transition cursor-pointer ${
              value === option
                ? "border-primary bg-primary/15 text-primary"
                : "border-outline-variant/25 bg-surface-container text-on-surface-variant"
            }`}
          >
            {getLabel(option)}
          </button>
        ))}
      </div>
    </div>
  );
}
