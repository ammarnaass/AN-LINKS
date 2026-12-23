"use client";

import React from "react";
import { Share2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import type {
  AppearanceConfig,
  BioSocialColorMode,
  BioSocialIconShape,
  BioSocialIconSize,
  PartialAppearanceConfig,
} from "@/shared/types/appearance-config.types";

interface SocialBarControlsProps {
  config: AppearanceConfig;
  onPatch: (patch: PartialAppearanceConfig) => void;
}

const SHAPES: BioSocialIconShape[] = ["circle", "rounded", "square", "pill"];
const SIZES: BioSocialIconSize[] = ["sm", "md", "lg"];
const COLOR_MODES: BioSocialColorMode[] = ["theme", "brand", "accent", "monochrome"];

export function SocialBarControls({ config, onPatch }: SocialBarControlsProps) {
  const { t } = useTranslation();

  return (
    <div className="space-y-3 pt-3 border-t border-outline-variant/15">
      <div className="flex items-center gap-2">
        <Share2 className="w-3.5 h-3.5 text-primary" />
        <h4 className="text-xs font-bold text-on-surface">{t("appearance.socialBar.title")}</h4>
      </div>

      <div className="space-y-1.5">
        <span className="text-[11px] font-semibold text-on-surface-variant block">
          {t("appearance.socialBar.shapeLabel")}
        </span>
        <div className="grid grid-cols-4 gap-1.5">
          {SHAPES.map((sh) => (
            <button
              key={sh}
              type="button"
              onClick={() => onPatch({ socialIconShape: sh })}
              className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                config.socialIconShape === sh
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-outline-variant/25 bg-surface-container text-on-surface-variant"
              }`}
            >
              {t(`appearance.socialBar.shapes.${sh}`)}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <span className="text-[11px] font-semibold text-on-surface-variant block">
            {t("appearance.socialBar.sizeLabel")}
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            {SIZES.map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => onPatch({ socialIconSize: sz })}
                className={`py-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                  config.socialIconSize === sz
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-outline-variant/25 bg-surface-container text-on-surface-variant"
                }`}
              >
                {t(`appearance.socialBar.sizes.${sz}`)}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="text-[11px] font-semibold text-on-surface-variant block">
            {t("appearance.socialBar.colorModeLabel")}
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {COLOR_MODES.map((cm) => (
              <button
                key={cm}
                type="button"
                onClick={() => onPatch({ socialIconColorMode: cm })}
                className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border transition cursor-pointer truncate ${
                  config.socialIconColorMode === cm
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-outline-variant/25 bg-surface-container text-on-surface-variant"
                }`}
              >
                {t(`appearance.socialBar.colors.${cm}`)}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
