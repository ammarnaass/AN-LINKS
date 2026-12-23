"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import type { BioSectionKey } from "@/shared/types/appearance-config.types";
import { resolveThemeStyles } from "../../utils/theme-resolver";
import { resolveAppearanceConfig } from "../../utils/appearance-config.schema";
import { computeAppearanceStyles, hexToRgba } from "../../utils/appearance-styles.resolver";
import { getAvatarFrameStyles } from "../../utils/avatar-frame.utils";
import { BORDER_RADIUS_MAP } from "../../constants/theme-tokens";
import { isLinkWithinSchedule } from "../../utils/link-schedule";
import { PhoneProfileHeader } from "./PhoneProfileHeader";
import { PhoneSectionRenderer } from "./PhoneSectionRenderer";
import { PhoneSocialsBar } from "./PhoneSocialsBar";
import { PhoneFooterBar } from "./PhoneFooterBar";
import { PhoneAiCopilotPreview } from "./PhoneAiCopilotPreview";
import type { PhoneScreenContentProps } from "./phone-screen.types";

export type { PhoneScreenContentProps };

export function PhoneScreenContent({
  displayName,
  username,
  bio,
  avatarUrl,
  location,
  avatarFrameShape,
  avatarBorderWidth,
  avatarBorderColor,
  badgeEnabled = true,
  badgeShape,
  badgeSize,
  badgeColor,
  badgeIcon,
  links = [],
  socials = [],
  themeKey,
  accentColor,
  buttonStyle,
  borderRadius = "rounded-xl",
  font,
  backgroundType,
  customBackground,
  buttonShadow,
  socialPosition = "top",
  bgOverlayOpacity,
  cardStyle,
  layoutMode,
  appearanceConfig,
  servicesCount = 0,
  productsCount = 0,
  previewProducts = [],
  newsletterEnabled = true,
  newsletterTitle,
  allowRemoveBranding = false,
  allowAiCopilot = false,
  onFocusSection,
}: PhoneScreenContentProps) {
  const { locale } = useTranslation();
  const styles = resolveThemeStyles({
    themeKey,
    accentColor,
    buttonStyle,
    borderRadius,
    font,
    backgroundType,
    customBackground,
    buttonShadow,
    bgOverlayOpacity,
    cardStyle,
  });

  const cfg = resolveAppearanceConfig(appearanceConfig);
  const computed = computeAppearanceStyles(
    cfg,
    accentColor,
    bgOverlayOpacity ?? 40,
    backgroundType === "IMAGE" && Boolean(customBackground)
  );
  const frameStyles = getAvatarFrameStyles(
    avatarFrameShape || "circle",
    avatarBorderWidth || "2",
    avatarBorderColor,
    accentColor || "#4edea3"
  );

  const activeLinks = (links || [])
    .filter((l) => l.isActive !== false && !l.isArchived && isLinkWithinSchedule(l))
    .sort((a, b) => Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned)));
  const fallbackChar = locale === "ar" ? "ر" : "A";
  const initialLetter = (displayName?.trim()?.charAt(0) || username?.trim()?.charAt(0) || fallbackChar).toUpperCase();
  const resolvedRadius = BORDER_RADIUS_MAP[borderRadius || "rounded-xl"] || borderRadius || "rounded-xl";

  const socialBar = (
    <PhoneSocialsBar
      socials={socials}
      socialIconClass={styles.socialIconClass}
      socialStyles={computed.socialStyles}
      onFocus={() => onFocusSection?.("sections")}
    />
  );

  const hasExplicitOrder = Boolean(
    appearanceConfig && typeof appearanceConfig === "object" && Array.isArray((appearanceConfig as { sectionOrder?: unknown }).sectionOrder)
  );
  const effectiveSections: BioSectionKey[] = hasExplicitOrder
    ? cfg.sectionOrder
    : socialPosition === "bottom"
      ? [...cfg.sectionOrder.filter((s) => s !== "socials"), "socials"]
      : ["socials", ...cfg.sectionOrder.filter((s) => s !== "socials")];

  const hasExplicitBranding = Boolean(
    appearanceConfig && typeof appearanceConfig === "object" && typeof (appearanceConfig as { showFooterBranding?: unknown }).showFooterBranding === "boolean"
  );
  const showBranding = !allowRemoveBranding || (hasExplicitBranding ? cfg.showFooterBranding : false);
  const showCopilot = Boolean(allowAiCopilot && cfg.showAiCopilot);

  return (
    <div
      className={`relative w-full h-full min-h-full flex flex-col items-center justify-between px-3 pt-11 pb-5 select-none overflow-y-auto no-scrollbar ${styles.fontClass}`}
    >
      <div
        className={`absolute inset-0 pointer-events-none ${styles.backgroundClass}`}
        style={{
          ...styles.backgroundStyle,
          ...computed.bgFilterStyle,
          ...(backgroundType === "IMAGE" ? { backgroundSize: cfg.bgSize } : {}),
        }}
      />
      {computed.bgPatternStyle && <div className="absolute inset-0 pointer-events-none" style={computed.bgPatternStyle} />}
      {computed.overlayStyle && <div className="absolute inset-0 pointer-events-none" style={computed.overlayStyle} />}
      {computed.ambientGlowColor && (
        <div
          className="absolute -top-12 end-2 w-44 h-44 rounded-full blur-[65px] pointer-events-none"
          style={{ backgroundColor: hexToRgba(computed.ambientGlowColor, 26) }}
        />
      )}

      <div
        className={`relative z-10 w-full flex flex-col overflow-hidden transition-all duration-300 ${styles.cardClass} ${computed.frameClassName} ${computed.densityGapClass} ${computed.headerContainerAlignClass}`}
        style={{ ...computed.frameStyle, maxWidth: "100%" }}
      >
        {cfg.coverBannerUrl && (
          <div
            onClick={() => onFocusSection?.("identity")}
            className="w-[calc(100%+2.5rem)] -mx-5 -mt-5 mb-3 overflow-hidden shrink-0 cursor-pointer"
            style={{ height: `${Math.round(cfg.coverBannerHeight * 0.65)}px`, opacity: cfg.coverBannerOpacity / 100 }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={cfg.coverBannerUrl} alt="" className="w-full h-full object-cover" />
          </div>
        )}

        <PhoneProfileHeader
          displayName={displayName}
          username={username}
          bio={cfg.showBio ? bio : null}
          avatarUrl={avatarUrl}
          location={cfg.showLocation ? location : null}
          initialLetter={initialLetter}
          frameClass={frameStyles.containerClass}
          frameStyle={{
            ...frameStyles.containerStyle,
            width: `${Math.round(cfg.avatarSize * 0.72)}px`,
            height: `${Math.round(cfg.avatarSize * 0.72)}px`,
            ...(cfg.avatarGlow ? { boxShadow: `0 0 22px ${hexToRgba(accentColor || "#4edea3", 45)}` } : {}),
          }}
          avatarShadowClass={computed.avatarShadowClass}
          badgeEnabled={badgeEnabled}
          badgeShape={badgeShape}
          badgeSize={badgeSize}
          badgeColor={badgeColor}
          badgeIcon={badgeIcon}
          accentColor={accentColor}
          textPrimaryClass={styles.textPrimaryClass}
          textSecondaryClass={styles.textSecondaryClass}
          displayNameStyle={computed.displayNameStyle}
          bioStyle={computed.bioStyle}
          bioLineHeightClass={computed.bioLineHeightClass}
          headerContainerAlignClass={computed.headerContainerAlignClass}
          headerTextAlignClass={computed.headerTextAlignClass}
          showShareQr={cfg.showShareQr}
          showLinksCount={cfg.showLinksCount}
          linksCount={activeLinks.length}
          onFocus={() => onFocusSection?.("identity")}
        />

        {socialPosition !== "bottom" && !effectiveSections.includes("socials") && socialBar}

        <PhoneSectionRenderer
          effectiveSections={effectiveSections}
          socialBar={socialBar}
          activeLinks={activeLinks}
          cfg={cfg}
          computed={computed}
          layoutMode={layoutMode}
          themeKey={themeKey}
          buttonStyle={buttonStyle}
          borderRadius={borderRadius}
          accentColor={accentColor}
          buttonShadow={buttonShadow}
          resolvedRadius={resolvedRadius}
          buttonClass={styles.buttonClass}
          productsCount={productsCount}
          previewProducts={previewProducts}
          servicesCount={servicesCount}
          newsletterEnabled={newsletterEnabled}
          newsletterTitle={newsletterTitle}
          onFocusSection={onFocusSection}
        />
      </div>

      <PhoneFooterBar
        showBranding={showBranding}
        showReport={cfg.showFooterReport}
        onFocus={() => onFocusSection?.("sections")}
      />

      <PhoneAiCopilotPreview
        visible={showCopilot}
        position={cfg.aiCopilotPosition}
        accentColor={accentColor}
        onFocus={() => onFocusSection?.("sections")}
      />
    </div>
  );
}
