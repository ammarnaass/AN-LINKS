"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Box, Palette, Sparkles, UserCircle2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import {
  DEFAULT_APPEARANCE_CONFIG,
  mergeAppearanceConfig,
  resolveAppearanceConfig,
} from "@/shared/utils/appearance-config.schema";
import type { PartialAppearanceConfig } from "@/shared/types/appearance-config.types";
import { THEMES, ThemeConfig } from "../constants/themes";
import { ProfileData, CardStyle } from "../types/appearance.types";
import { AppearanceAccordionSection } from "./AppearanceAccordionSection";
import { ProfileEditorCard } from "./ProfileEditorCard";
import { ThemePresetsGrid } from "./ThemePresetsGrid";
import { BackgroundPicker } from "./BackgroundPicker";
import { CardStylePicker } from "./CardStylePicker";
import { HeaderBannerControls } from "./studio/HeaderBannerControls";
import { AtmosphereControls } from "./studio/AtmosphereControls";
import { FrameContainerControls } from "./studio/FrameContainerControls";
import { ContrastSafetyNotice } from "./studio/ContrastSafetyNotice";
import { ThemeCustomizerAdvancedSections } from "./ThemeCustomizerAdvancedSections";

export type StudioSectionKey = "identity" | "theme" | "frame" | "buttons" | "typography" | "sections";

interface ThemeCustomizerProps {
  profile: ProfileData;
  onProfileChange: (newProfile: ProfileData) => void;
  allowRemoveBranding?: boolean;
  allowAiCopilot?: boolean;
  focusRequest?: { section: StudioSectionKey; nonce: number } | null;
}

export function ThemeCustomizer({
  profile,
  onProfileChange,
  allowRemoveBranding = false,
  allowAiCopilot = false,
  focusRequest,
}: ThemeCustomizerProps) {
  const { locale } = useTranslation();
  const l = (ar: string, en: string, fr: string) => (locale === "en" ? en : locale === "fr" ? fr : ar);

  const [open, setOpen] = useState<Record<StudioSectionKey, boolean>>({
    identity: true,
    theme: true,
    frame: false,
    buttons: false,
    typography: false,
    sections: false,
  });
  const sectionRefs = useRef<Partial<Record<StudioSectionKey, HTMLDivElement | null>>>({});

  useEffect(() => {
    if (!focusRequest) return;
    setOpen((prev) => ({ ...prev, [focusRequest.section]: true }));
    sectionRefs.current[focusRequest.section]?.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
  }, [focusRequest]);

  const toggle = (key: StudioSectionKey) => setOpen((prev) => ({ ...prev, [key]: !prev[key] }));
  const config = useMemo(() => resolveAppearanceConfig(profile.appearanceConfig), [profile.appearanceConfig]);

  const handleChange = (field: keyof ProfileData, value: string | boolean | null) => {
    onProfileChange({ ...profile, [field]: value });
  };
  const handlePatchConfig = (patch: PartialAppearanceConfig) => {
    onProfileChange({ ...profile, appearanceConfig: mergeAppearanceConfig(profile.appearanceConfig, patch) });
  };
  const handleResetConfig = () => {
    onProfileChange({
      ...profile,
      appearanceConfig: { ...DEFAULT_APPEARANCE_CONFIG, sectionOrder: [...DEFAULT_APPEARANCE_CONFIG.sectionOrder] },
    });
  };
  const handleSelectTheme = (theme: ThemeConfig) => {
    onProfileChange({ ...profile, themeKey: theme.id, accentColor: theme.accentColor });
  };
  const handleBackgroundChange = (type: "THEME" | "SOLID" | "GRADIENT" | "IMAGE", value?: string | null) => {
    onProfileChange({ ...profile, backgroundType: type, customBackground: value ?? null });
  };

  const currentTheme = profile.themeKey && THEMES[profile.themeKey] ? THEMES[profile.themeKey] : THEMES.layanDark;

  return (
    <div className="space-y-4">
      <ContrastSafetyNotice
        config={config}
        isLightTheme={!currentTheme.isDark}
        accentColor={profile.accentColor}
        onPatch={handlePatchConfig}
      />

      <div ref={(el) => { sectionRefs.current.identity = el; }}>
        <AppearanceAccordionSection
          title={l("الهوية والصورة والغلاف", "Identity, Avatar & Cover Banner", "Identité, avatar et bannière")}
          subtitle={l("الاسم، النبذة، الموقع، الصورة الشخصية والغلاف", "Display name, bio, location, avatar & banner", "Nom, bio, lieu, avatar et bannière")}
          icon={UserCircle2}
          isOpen={open.identity}
          onToggle={() => toggle("identity")}
        >
          <ProfileEditorCard profile={profile} currentTheme={currentTheme} onChange={handleChange} />
          <HeaderBannerControls config={config} onPatch={handlePatchConfig} />
        </AppearanceAccordionSection>
      </div>

      <div ref={(el) => { sectionRefs.current.theme = el; }}>
        <AppearanceAccordionSection
          title={l("القالب والخلفية والأجواء", "Theme, Background & Atmosphere", "Thème, fond et atmosphère")}
          subtitle={l("القوالب، الألوان، الأنماط الهندسية، الضبابية والتوهج", "Presets, patterns, blur, brightness & glow", "Modèles, motifs, flou et halo")}
          icon={Sparkles}
          isOpen={open.theme}
          onToggle={() => toggle("theme")}
        >
          <ThemePresetsGrid selectedThemeKey={profile.themeKey || "layanDark"} onSelectTheme={handleSelectTheme} />
          <BackgroundPicker
            backgroundType={(profile.backgroundType as "THEME" | "SOLID" | "GRADIENT" | "IMAGE") || "THEME"}
            customBackground={profile.customBackground}
            bgOverlayOpacity={profile.bgOverlayOpacity}
            activeThemeName={locale === "ar" ? currentTheme.nameAr : currentTheme.name}
            onBackgroundChange={handleBackgroundChange}
            onOverlayOpacityChange={(op) => onProfileChange({ ...profile, bgOverlayOpacity: op })}
          />
          <AtmosphereControls config={config} onPatch={handlePatchConfig} />
        </AppearanceAccordionSection>
      </div>

      <div ref={(el) => { sectionRefs.current.frame = el; }}>
        <AppearanceAccordionSection
          title={l("الإطار الرئيسي والحاوية", "Main Frame & Glass Container", "Cadre principal et verre")}
          subtitle={l("العرض، الشفافية، ضبابية الزجاج، الحدود والظل", "Width, opacity, backdrop blur, border & shadow", "Largeur, opacité, flou et bordure")}
          icon={Box}
          isOpen={open.frame}
          onToggle={() => toggle("frame")}
        >
          <CardStylePicker cardStyle={(profile.cardStyle as CardStyle) || "glass"} onCardStyleChange={(st) => handleChange("cardStyle", st)} />
          <FrameContainerControls config={config} onPatch={handlePatchConfig} />
        </AppearanceAccordionSection>
      </div>

      <ThemeCustomizerAdvancedSections
        profile={profile}
        config={config}
        open={open}
        sectionRefs={sectionRefs}
        allowRemoveBranding={allowRemoveBranding}
        allowAiCopilot={allowAiCopilot}
        l={l}
        onToggle={toggle}
        onChange={handleChange}
        onPatchConfig={handlePatchConfig}
        onResetConfig={handleResetConfig}
      />

      <div className="flex items-center justify-end gap-2 text-[11px] text-on-surface-variant px-1">
        <Palette className="w-3.5 h-3.5 text-primary" />
        <span>{l("كل تغيير ينعكس فوراً في المعاينة ويُحفظ تلقائياً", "Every change updates live and autosaves", "Chaque modification s'applique en direct")}</span>
      </div>
    </div>
  );
}
