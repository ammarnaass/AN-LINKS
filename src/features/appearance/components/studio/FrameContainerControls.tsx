"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import type { AppearanceConfig, PartialAppearanceConfig } from "@/shared/types/appearance-config.types";
import {
  FRAME_BLURS,
  FRAME_PADDINGS,
  FRAME_RADII,
  FRAME_SHADOWS,
  getFramePaddingLabel,
  getFrameShadowLabel,
} from "./frame-container-controls.constants";
import { FrameChoiceGroup } from "./FrameChoiceGroup";
import { FrameColorField } from "./FrameColorField";
import { FrameRangeSlider } from "./FrameRangeSlider";

interface StudioControlProps {
  config: AppearanceConfig;
  onPatch: (patch: PartialAppearanceConfig) => void;
}

export function FrameContainerControls({ config, onPatch }: StudioControlProps) {
  const { locale } = useTranslation();
  const isEn = locale === "en";
  const isFr = locale === "fr";
  const l = (ar: string, en: string, fr: string) => (isEn ? en : isFr ? fr : ar);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <FrameRangeSlider
          label={l("عرض الإطار الرئيسي", "Frame Max Width", "Largeur max")}
          displayValue={`${config.frameMaxWidth}px`}
          min={380}
          max={720}
          step={10}
          value={config.frameMaxWidth}
          onChange={(frameMaxWidth) => onPatch({ frameMaxWidth })}
        />
        <FrameRangeSlider
          label={l("شفافية خلفية الإطار", "Frame Opacity", "Opacité du cadre")}
          displayValue={`${config.frameBgOpacity}%`}
          min={0}
          max={100}
          step={5}
          value={config.frameBgOpacity}
          onChange={(frameBgOpacity) => onPatch({ frameBgOpacity })}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <FrameColorField
          label={l("لون الإطار", "Frame Color", "Couleur du cadre")}
          value={config.frameBgColor}
          fallbackValue="#111827"
          clearLabel={l("مسح", "Clear", "Eff.")}
          onClear={() => onPatch({ frameBgColor: null })}
          onChange={(frameBgColor) => onPatch({ frameBgColor })}
        />
        <FrameColorField
          label={l("لون الحدود", "Border Color", "Couleur bordure")}
          value={config.frameBorderColor}
          fallbackValue="#4edea3"
          clearLabel={l("مسح", "Clear", "Eff.")}
          onClear={() => onPatch({ frameBorderColor: null })}
          onChange={(frameBorderColor) => onPatch({ frameBorderColor })}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <FrameChoiceGroup
          label={l("انحناء الإطار", "Corner Radius", "Arrondi")}
          options={FRAME_RADII}
          value={config.frameRadius}
          gridClass="grid-cols-5"
          getLabel={(r) => r}
          onSelect={(frameRadius) => onPatch({ frameRadius })}
        />
        <FrameChoiceGroup
          label={l("ضبابية الزجاج", "Glass Blur", "Flou verre")}
          options={FRAME_BLURS}
          value={config.frameBackdropBlur}
          gridClass="grid-cols-5"
          getLabel={(b) => b}
          onSelect={(frameBackdropBlur) => onPatch({ frameBackdropBlur })}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <FrameChoiceGroup
          label={l("الحشو الداخلي", "Padding", "Marge interne")}
          options={FRAME_PADDINGS}
          value={config.framePadding}
          gridClass="grid-cols-3"
          getLabel={(p) => getFramePaddingLabel(p, l)}
          onSelect={(framePadding) => onPatch({ framePadding })}
        />
        <FrameChoiceGroup
          label={l("ظل الإطار", "Shadow", "Ombre")}
          options={FRAME_SHADOWS}
          value={config.frameShadow}
          gridClass="grid-cols-4"
          getLabel={(s) => getFrameShadowLabel(s, l)}
          onSelect={(frameShadow) => onPatch({ frameShadow })}
        />
      </div>

      <FrameRangeSlider
        label={l("سمك حدود الإطار", "Border Width", "Épaisseur bordure")}
        displayValue={`${config.frameBorderWidth}px`}
        min={0}
        max={4}
        value={config.frameBorderWidth}
        onChange={(frameBorderWidth) => onPatch({ frameBorderWidth })}
      />
    </div>
  );
}
