import React from "react";
import { Sparkles } from "lucide-react";
import { SocialIcons } from "../SocialIcons";
import { resolveThemeStyles } from "../../utils/theme-resolver";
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

  const socialIconsBar = socials && socials.length > 0 ? (
    <div className="flex items-center justify-center flex-wrap gap-2 my-2.5 p-2 bg-surface-container/70 rounded-full border border-white/5">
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

  return (
    <div
      className={`relative w-full h-full min-h-full flex flex-col items-center justify-between px-4 pt-12 pb-6 select-none overflow-y-auto no-scrollbar ${styles.backgroundClass} ${styles.fontClass}`}
      style={styles.backgroundStyle}
    >
      {styles.overlayStyle && (
        <div className="absolute inset-0 pointer-events-none z-0" style={styles.overlayStyle} />
      )}
      <div className={`relative z-10 w-full flex flex-col items-center p-3 rounded-2xl transition-all duration-300 ${styles.cardClass}`}>
        {/* Profile Header */}
        <PhoneProfileHeader
          displayName={displayName}
          username={username}
          bio={bio}
          avatarUrl={avatarUrl}
          location={location}
          initialLetter={initialLetter}
          frameClass={frameStyles.containerClass}
          frameStyle={frameStyles.containerStyle}
          badgeEnabled={badgeEnabled}
          badgeShape={badgeShape}
          badgeSize={badgeSize}
          badgeColor={badgeColor}
          badgeIcon={badgeIcon}
          accentColor={accentColor}
          textPrimaryClass={styles.textPrimaryClass}
          textSecondaryClass={styles.textSecondaryClass}
        />

        {/* Top Socials */}
        {socialPosition !== "bottom" && socialIconsBar}

        {/* Dynamic Links List or Bento Grid */}
        <PhoneLinksSection
          activeLinks={activeLinks}
          layoutMode={layoutMode}
          themeKey={themeKey}
          buttonStyle={buttonStyle}
          borderRadius={borderRadius}
          accentColor={accentColor}
          buttonShadow={buttonShadow}
          resolvedRadius={resolvedRadius}
          buttonClass={styles.buttonClass}
          buttonStyleProps={styles.buttonStyleProps}
        />

        <PhoneBookingsBadge servicesCount={servicesCount} />

        {/* Bottom Socials */}
        {socialPosition === "bottom" && socialIconsBar}
      </div>

      {/* Footer Branding */}
      <div className="pt-4 pb-2 flex items-center gap-1 text-[11px] text-outline mt-auto shrink-0">
        <Sparkles className="w-3 h-3 text-primary" />
        <span>مدعوم بواسطة AN LINKS</span>
      </div>
    </div>
  );
}
