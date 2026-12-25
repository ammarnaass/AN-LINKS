"use client";

import React from "react";

interface FrameRangeSliderProps {
  label: string;
  displayValue: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (value: number) => void;
}

export function FrameRangeSlider({
  label,
  displayValue,
  min,
  max,
  step,
  value,
  onChange,
}: FrameRangeSliderProps) {
  return (
    <label className="space-y-1.5 block">
      <span className="text-xs font-semibold text-on-surface-variant flex justify-between">
        <span>{label}</span>
        <span className="text-primary font-bold">{displayValue}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-primary cursor-pointer"
      />
    </label>
  );
}
