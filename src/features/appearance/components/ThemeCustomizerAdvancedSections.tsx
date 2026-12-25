"use client";

import React from "react";
import { Layers, MousePointerClick, Type } from "lucide-react";
import type { AppearanceConfig, PartialAppearanceConfig } from "@/shared/types/appearance-config.types";
import type { ProfileData } from "../types/appearance.types";
import type { StudioSectionKey } from "./ThemeCustomizer";
import { AppearanceAccordionSection } from "./AppearanceAccordionSection";
import { ButtonAndRadiusPicker } from "./ButtonAndRadiusPicker";
import { FontPicker } from "./FontPicker";
import { LayoutModePicker } from "./LayoutModePicker";
import { LinksButtonsControls } from "./studio/LinksButtonsControls";
import { TypographySpacingControls } from "./studio/TypographySpacingControls";
import { SectionsOrderControls } from "./studio/SectionsOrderControls";
import { SocialBarControls } from "./studio/SocialBarControls";
import { ModulesCompactnessControls } from "./studio/ModulesCompactnessControls";
import { BrandingCopilotControls } from "./studio/BrandingCopilotControls";

interface ThemeCustomizerAdvancedSectionsProps {
  profile: ProfileData;
  config: AppearanceConfig;
  open: Record<StudioSectionKey, boolean>;
  sectionRefs: React.MutableRefObject<Partial<Record<StudioSectionKey, HTMLDivElement | null>>>;
  allowRemoveBranding: boolean;
  allowAiCopilot: boolean;
  l: (ar: string, en: string, fr: string) => string;
  onToggle: (key: StudioSectionKey) => void;
  onChange: (field: keyof ProfileData, value: string | boolean | null) => void;
  onPatchConfig: (patch: PartialAppearanceConfig) => void;
  onResetConfig: () => void;
}

export function ThemeCustomizerAdvancedSections({
  profile,
  config,
  open,
  sectionRefs,
  allowRemoveBranding,
  allowAiCopilot,
  l,
  onToggle,
  onChange,
  onPatchConfig,
  onResetConfig,
}: ThemeCustomizerAdvancedSectionsProps) {
  return (
    <>
      <div ref={(el) => { sectionRefs.current.buttons = el; }}>
        <AppearanceAccordionSection
          title={l("الروابط والأزرار والتفاعل", "Links, Buttons & Motion", "Liens, boutons et animations")}
          subtitle={l("النمط، الألوان المخصصة، المسافات وحركات التمرير", "Style, custom colors, gap, height & hover", "Style, couleurs, espacement et survol")}
          icon={MousePointerClick}
          isOpen={open.buttons}
          onToggle={() => onToggle("buttons")}
        >
          <ButtonAndRadiusPicker
            buttonStyle={profile.buttonStyle || "filled"}
            borderRadius={profile.borderRadius || "rounded-xl"}
            buttonShadow={profile.buttonShadow || "none"}
            onStyleChange={(st) => onChange("buttonStyle", st)}
            onRadiusChange={(rad) => onChange("borderRadius", rad)}
            onShadowChange={(sh) => onChange("buttonShadow", sh)}
          />
          <LinksButtonsControls config={config} onPatch={onPatchConfig} />
          <SocialBarControls config={config} onPatch={onPatchConfig} />
        </AppearanceAccordionSection>
      </div>

      <div ref={(el) => { sectionRefs.current.typography = el; }}>
        <AppearanceAccordionSection
          title={l("الخطوط والألوان والإيقاع البصري", "Typography & Spacing Rhythm", "Typographie et espacement")}
          subtitle={l("الخط، ألوان النصوص، الأحجام وتباعد الأسطر", "Font, text colors, sizes & density", "Police, couleurs, tailles et densité")}
          icon={Type}
          isOpen={open.typography}
          onToggle={() => onToggle("typography")}
        >
          <FontPicker selectedFont={profile.font || "Cairo"} onFontChange={(f) => onChange("font", f)} />
          <TypographySpacingControls config={config} onPatch={onPatchConfig} />
        </AppearanceAccordionSection>
      </div>

      <div ref={(el) => { sectionRefs.current.sections = el; }}>
        <AppearanceAccordionSection
          title={l("ترتيب الأقسام والتخطيط", "Sections Order & Layout", "Ordre des sections et disposition")}
          subtitle={l("LIST أو Bento، كثافة الوحدات، التذييل والمساعد الذكي", "Mode, section order, card styles & branding", "Mode, ordre, densité et marque")}
          icon={Layers}
          isOpen={open.sections}
          onToggle={() => onToggle("sections")}
        >
          <LayoutModePicker layoutMode={profile.layoutMode || "LIST"} onLayoutModeChange={(mode) => onChange("layoutMode", mode)} />
          <SectionsOrderControls config={config} onPatch={onPatchConfig} onReset={onResetConfig} />
          <ModulesCompactnessControls config={config} onPatch={onPatchConfig} />
          <BrandingCopilotControls
            config={config}
            allowRemoveBranding={allowRemoveBranding}
            allowAiCopilot={allowAiCopilot}
            onPatch={onPatchConfig}
          />
        </AppearanceAccordionSection>
      </div>
    </>
  );
}
