"use client";

import React from "react";

interface FrameColorFieldProps {
  label: string;
  value?: string | null;
  fallbackValue: string;
  clearLabel: string;
  onClear: () => void;
  onChange: (value: string) => void;
}

export function FrameColorField({
  label,
  value,
  fallbackValue,
  clearLabel,
  onClear,
  onChange,
}: FrameColorFieldProps) {
  return (
    <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-surface-container border border-outline-variant/25">
      <span className="text-xs font-semibold text-on-surface">{label}</span>
      <div className="flex items-center gap-2">
        {value && (
          <button
            type="button"
            onClick={onClear}
            className="text-[10px] text-on-surface-variant hover:text-error cursor-pointer"
          >
            {clearLabel}
          </button>
        )}
        <input
          type="color"
          value={value || fallbackValue}
          onChange={(e) => onChange(e.target.value)}
          className="w-8 h-7 rounded cursor-pointer border-0 bg-transparent"
        />
      </div>
    </label>
  );
}
