"use client";

import React from "react";
import { LinkData } from "../types/links.types";
import { AdvancedColorPicker } from "@/features/appearance";

interface LinkColorOverridesProps {
  link: LinkData;
  onUpdate: (updated: LinkData) => void;
}

const COLOR_FIELDS: {
  key: "customBgColor" | "customTextColor" | "customBorderColor";
  label: string;
  fallback: string;
}[] = [
  { key: "customBgColor", label: "لون خلفية الزر", fallback: "#1e293b" },
  { key: "customTextColor", label: "لون نص الزر", fallback: "#ffffff" },
  { key: "customBorderColor", label: "لون الإطار (Border)", fallback: "#4edea3" },
];

/** Per-link color override pickers for background, text, and border. */
export function LinkColorOverrides({ link, onUpdate }: LinkColorOverridesProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
      {COLOR_FIELDS.map(({ key, label, fallback }) => (
        <div
          key={key}
          className="p-2.5 rounded-xl bg-surface-container-lowest/60 border border-outline-variant/30 space-y-2"
        >
          <div className="flex items-center justify-between">
            <label className="font-semibold text-on-surface">{label}</label>
            {link[key] && (
              <button
                type="button"
                onClick={() => onUpdate({ ...link, [key]: null })}
                className="text-[10px] text-on-surface-variant hover:text-error"
              >
                تلقائي
              </button>
            )}
          </div>
          <AdvancedColorPicker
            value={link[key] || fallback}
            onChange={(hex) => onUpdate({ ...link, [key]: hex })}
          />
        </div>
      ))}
    </div>
  );
}
