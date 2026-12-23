"use client";

import React from "react";
import { LayoutGrid } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import type {
  AppearanceConfig,
  BioModuleCardStyle,
  PartialAppearanceConfig,
} from "@/shared/types/appearance-config.types";

interface ModulesCompactnessControlsProps {
  config: AppearanceConfig;
  onPatch: (patch: PartialAppearanceConfig) => void;
}

const MODULES: Array<{
  key: "storeStyle" | "bookingStyle" | "newsletterStyle";
  labelKey: string;
}> = [
  { key: "storeStyle", labelKey: "appearance.moduleStyles.storeLabel" },
  { key: "bookingStyle", labelKey: "appearance.moduleStyles.bookingLabel" },
  { key: "newsletterStyle", labelKey: "appearance.moduleStyles.newsletterLabel" },
];

export function ModulesCompactnessControls({ config, onPatch }: ModulesCompactnessControlsProps) {
  const { t } = useTranslation();

  return (
    <div className="space-y-3 pt-3 border-t border-outline-variant/15">
      <div className="flex items-center gap-2">
        <LayoutGrid className="w-3.5 h-3.5 text-primary" />
        <h4 className="text-xs font-bold text-on-surface">{t("appearance.moduleStyles.title")}</h4>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {MODULES.map(({ key, labelKey }) => (
          <div key={key} className="p-2.5 rounded-xl bg-surface-container border border-outline-variant/25 space-y-1.5">
            <span className="text-[11px] font-bold text-on-surface block">{t(labelKey)}</span>
            <div className="grid grid-cols-2 gap-1">
              {(["full", "compact"] as BioModuleCardStyle[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onPatch({ [key]: mode })}
                  className={`py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                    config[key] === mode
                      ? "border-primary bg-primary/15 text-primary"
                      : "border-outline-variant/20 bg-surface-container-low text-on-surface-variant"
                  }`}
                >
                  {t(`appearance.moduleStyles.${mode}`)}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
