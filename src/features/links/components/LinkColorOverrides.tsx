"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import { LinkData } from "../types/links.types";
import { AdvancedColorPicker } from "@/features/appearance";

interface LinkColorOverridesProps {
  link: LinkData;
  onUpdate: (updated: LinkData) => void;
}

/** Per-link color override pickers for background, text, and border. */
export function LinkColorOverrides({ link, onUpdate }: LinkColorOverridesProps) {
  const { t } = useTranslation();

  const COLOR_FIELDS: {
    key: "customBgColor" | "customTextColor" | "customBorderColor";
    label: string;
    fallback: string;
  }[] = [
    { key: "customBgColor", label: t("links.colorBg"), fallback: "#1e293b" },
    { key: "customTextColor", label: t("links.colorText"), fallback: "#ffffff" },
    { key: "customBorderColor", label: t("links.colorBorder"), fallback: "#4edea3" },
  ];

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
                {t("links.colorAuto")}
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
