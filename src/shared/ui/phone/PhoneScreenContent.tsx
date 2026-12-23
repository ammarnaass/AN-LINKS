import React from "react";
import { Sparkles } from "lucide-react";
import { SocialIcons } from "../SocialIcons";
import { resolveThemeStyles } from "../../utils/theme-resolver";
import { resolveAppearanceConfig } from "../../utils/appearance-config.schema";
import { computeAppearanceStyles, hexToRgba } from "../../utils/appearance-styles.resolver";
import { getAvatarFrameStyles } from "../../utils/avatar-frame.utils";
import { BORDER_RADIUS_MAP } from "../../constants/theme-tokens";
import { isLinkWithinSchedule } from "../../utils/link-schedule";
import { PhoneProfileHeader } from "./PhoneProfileHeader";
import { PhoneLinksSection } from "./PhoneLinksSection";
import { PhoneBookingsBadge } from "./PhoneBookingsBadge";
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
}: PhoneScreenContentProps) {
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
  const initialLetter = (displayName?.trim()?.charAt(0) || username?.trim()?.charAt(0) || "ر").toUpperCase();
  const resolvedRadius = BORDER_RADIUS_MAP[borderRadius || "rounded-xl"] || borderRadius || "rounded-xl";

  const socialIconsBar =
    socials && socials.length > 0 ? (
      <div className="flex items-center justify-center flex-wrap gap-2 my-2 p-2 bg-surface-container/70 rounded-full border border-white/5">
        {socials.map((s, idx) => (
          <span
            key={idx}
            className={`w-7 h-7 rounded-full flex items-center justify-center ${styles.socialIconClass || "text-on-surface-variant"}`}
          >
            <SocialIcons network={s.network} className="w-3.5 h-3.5" />
          </span>
        ))}
      </div>
    ) : null;

  const hasCoverBanner = Boolean(cfg.coverBannerUrl);
  const hasExplicitOrder =
    Boolean(appearanceConfig && typeof appearanceConfig === "object" && Array.isArray((appearanceConfig as { sectionOrder?: unknown }).sectionOrder));
  const effectiveSections = hasExplicitOrder
    ? cfg.sectionOrder
    : socialPosition === "bottom"
      ? [...cfg.sectionOrder.filter((s) => s !== "socials"), "socials"]
      : ["socials", ...cfg.sectionOrder.filter((s) => s !== "socials")];

  return (
    <div
      className={`relative w-full h-full min-h-full flex flex-col items-center justify-between px-3 pt-11 pb-5 select-none overflow-y-auto no-scrollbar ${styles.fontClass}`}
    >
      <div
        className={`absolute inset-0 pointer-events-none ${styles.backgroundClass}`}
        style={{ ...styles.backgroundStyle, ...computed.bgFilterStyle }}
      />
      {computed.bgPatternStyle && (
        <div className="absolute inset-0 pointer-events-none" style={computed.bgPatternStyle} />
      )}
      {computed.overlayStyle && (
        <div className="absolute inset-0 pointer-events-none" style={computed.overlayStyle} />
      )}
      {computed.ambientGlowColor && (
        <div
          className="absolute -top-12 end-2 w-44 h-44 rounded-full blur-[65px] pointer-events-none"
          style={{ backgroundColor: hexToRgba(computed.ambientGlowColor, 26) }}
        />
      )}

      <div
        className={`relative z-10 w-full flex flex-col overflow-hidden transition-all duration-300 ${styles.cardClass} ${computed.frameClassName} ${cfg.headerAlign === "start" ? "items-start text-start" : "items-center text-center"}`}
        style={{ ...computed.frameStyle, maxWidth: "100%" }}
      >
        {hasCoverBanner && (
          <div
            className="w-[calc(100%+2.5rem)] -mx-5 -mt-5 mb-3 overflow-hidden shrink-0"
            style={{ height: `${Math.round(cfg.coverBannerHeight * 0.65)}px`, opacity: cfg.coverBannerOpacity / 100 }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={cfg.coverBannerUrl || ""} alt="" className="w-full h-full object-cover" />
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
          badgeEnabled={badgeEnabled}
          badgeShape={badgeShape}
          badgeSize={badgeSize}
          badgeColor={badgeColor}
          badgeIcon={badgeIcon}
          accentColor={accentColor}
          textPrimaryClass={styles.textPrimaryClass}
          textSecondaryClass={styles.textSecondaryClass}
        />

        {socialPosition !== "bottom" && !effectiveSections.includes("socials") && socialIconsBar}

        {effectiveSections.map((section) => {
          if (section === "socials") return <React.Fragment key={section}>{socialIconsBar}</React.Fragment>;
          if (section === "links") {
            return (
              <PhoneLinksSection
                key={section}
                activeLinks={activeLinks}
                layoutMode={layoutMode}
                themeKey={themeKey}
                buttonStyle={buttonStyle}
                borderRadius={borderRadius}
                accentColor={accentColor}
                buttonShadow={buttonShadow}
                resolvedRadius={resolvedRadius}
                buttonClass={styles.buttonClass}
                buttonStyleProps={computed.buttonStyleOverride}
                gapStyle={computed.linksGapStyle}
                buttonHoverClass={computed.buttonHoverClass}
              />
            );
          }
          if (section === "booking" && cfg.showBooking) {
            return <PhoneBookingsBadge key={section} servicesCount={servicesCount} />;
          }
          return null;
        })}
      </div>

      <div className="relative z-10 pt-3 pb-1 flex items-center gap-1 text-[11px] text-outline mt-auto shrink-0">
        <Sparkles className="w-3 h-3 text-primary" />
        <span>مدعوم بواسطة AN LINKS</span>
      </div>
    </div>
  );
}
