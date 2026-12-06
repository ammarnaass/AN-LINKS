"use client";

import React, { useState, useEffect } from "react";
import { Pipette } from "lucide-react";
import { useTranslation } from "@/shared/i18n";

export interface ColorPreset {
  hex: string;
  label: string;
}

export const DEFAULT_COLOR_PALETTE: ColorPreset[] = [
  { hex: "#4edea3", label: "Emerald" },
  { hex: "#2563EB", label: "Royal Blue" },
  { hex: "#7C3AED", label: "Purple" },
  { hex: "#EC4899", label: "Pink" },
  { hex: "#F59E0B", label: "Amber" },
  { hex: "#EF4444", label: "Ruby" },
  { hex: "#06B6D4", label: "Cyan" },
  { hex: "#0f172a", label: "Dark Navy" },
  { hex: "#1e293b", label: "Slate" },
  { hex: "#0b0f17", label: "Charcoal" },
  { hex: "#faf7f2", label: "Ivory" },
  { hex: "#ffffff", label: "White" },
];

interface AdvancedColorPickerProps {
  value: string;
  onChange: (hex: string) => void;
  label?: string;
  palette?: ColorPreset[];
}

export function AdvancedColorPicker({
  value,
  onChange,
  label,
  palette,
}: AdvancedColorPickerProps) {
  const { t } = useTranslation();
  const [inputVal, setInputVal] = useState(value || "#4edea3");

  const resolvedLabel = label !== undefined ? label : t("appearance.colorPickerDefault");
  const resolvedPalette: ColorPreset[] = palette || [
    { hex: "#4edea3", label: t("appearance.colors.emerald") },
    { hex: "#2563EB", label: t("appearance.colors.royalBlue") },
    { hex: "#7C3AED", label: t("appearance.colors.purple") },
    { hex: "#EC4899", label: t("appearance.colors.pink") },
    { hex: "#F59E0B", label: t("appearance.colors.amber") },
    { hex: "#EF4444", label: t("appearance.colors.ruby") },
    { hex: "#06B6D4", label: t("appearance.colors.cyan") },
    { hex: "#0f172a", label: t("appearance.colors.darkNavy") },
    { hex: "#1e293b", label: t("appearance.colors.slate") },
    { hex: "#0b0f17", label: t("appearance.colors.charcoal") },
    { hex: "#faf7f2", label: t("appearance.colors.ivory") },
    { hex: "#ffffff", label: t("appearance.colors.white") },
  ];

  useEffect(() => {
    if (value) setInputVal(value);
  }, [value]);

  const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let raw = e.target.value.trim();
    if (!raw.startsWith("#")) raw = `#${raw}`;
    setInputVal(raw);

    if (/^#([0-9a-fA-F]{3,8})$/.test(raw)) {
      onChange(raw);
    }
  };

  const handleColorChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const hex = e.target.value;
    setInputVal(hex);
    onChange(hex);
  };

  const safeColor = /^#([0-9a-fA-F]{3,8})$/.test(inputVal) ? inputVal : "#4edea3";

  return (
    <div className="space-y-3">
      {resolvedLabel && <label className="block text-xs font-semibold text-on-surface">{resolvedLabel}</label>}

      <div className="flex items-center gap-3">
        <label className="relative cursor-pointer shrink-0">
          <input
            type="color"
            value={safeColor.slice(0, 7)}
            onChange={handleColorChange}
            className="sr-only"
          />
          <div
            className="w-11 h-11 rounded-xl border border-outline-variant/50 shadow-md transition-transform hover:scale-105 active:scale-95 flex items-center justify-center"
            style={{ backgroundColor: safeColor }}
          >
            <Pipette className="w-4 h-4 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]" />
          </div>
        </label>

        <div className="flex-1 relative">
          <input
            type="text"
            value={inputVal}
            onChange={handleTextChange}
            dir="ltr"
            placeholder="#4edea3"
            className="w-full h-11 px-3.5 bg-surface-container-lowest text-on-surface rounded-xl text-sm font-mono border border-outline-variant/40 focus:outline-none focus:border-primary text-center"
          />
        </div>
      </div>

      {resolvedPalette.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {resolvedPalette.map((item) => {
            const isSelected = value.toLowerCase() === item.hex.toLowerCase();
            return (
              <button
                key={item.hex}
                type="button"
                onClick={() => {
                  setInputVal(item.hex);
                  onChange(item.hex);
                }}
                className={`w-7 h-7 rounded-lg border transition-all ${
                  isSelected
                    ? "ring-2 ring-primary ring-offset-2 ring-offset-surface-container-low scale-110 border-white"
                    : "border-outline-variant/40 hover:scale-105"
                }`}
                style={{ backgroundColor: item.hex }}
                title={`${item.label} (${item.hex})`}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
