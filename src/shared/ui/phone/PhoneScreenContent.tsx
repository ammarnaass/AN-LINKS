import React from "react";
import { Sparkles } from "lucide-react";
import { SocialIcons } from "../SocialIcons";
import { resolveThemeStyles } from "../../utils/theme-resolver";
import { getAvatarFrameStyles } from "../../utils/avatar-frame.utils";
import { BORDER_RADIUS_MAP } from "../../constants/theme-tokens";
import { isLinkWithinSchedule } from "../../utils/link-schedule";
import { PhoneProfileHeader } from "./PhoneProfileHeader";
import { PhoneBentoLinkCard } from "./PhoneBentoLinkCard";
import { PhoneInteractiveLink } from "./PhoneInteractiveLink";
import { PhoneBookingsBadge } from "./PhoneBookingsBadge";

export interface PhoneScreenContentProps {
  displayName?: string;
  username?: string;
  bio?: string | null;
  avatarUrl?: string | null;
  location?: string | null;
  avatarFrameShape?: string | null;
  avatarBorderWidth?: string | null;
  avatarBorderColor?: string | null;
  badgeEnabled?: boolean | null;
  badgeShape?: string | null;
  badgeSize?: string | null;
  badgeColor?: string | null;
  badgeIcon?: string | null;
  links?: Array<{
    id: string;
    title: string;
    url: string;
    isActive?: boolean;
    isArchived?: boolean;
    isPinned?: boolean;
    position?: number;
    scheduledStart?: string | null;
    scheduledEnd?: string | null;
    hasPin?: boolean;
    isSensitive?: boolean;
    thumbnailUrl?: string | null;
    customBgColor?: string | null;
    customTextColor?: string | null;
    customBorderColor?: string | null;
    customShadow?: string | null;
    bentoSpan?: string | null;
    type?: string;
  }>;
  socials?: Array<{ network: string; url: string; position?: number }>;
  themeKey?: string | null;
  accentColor?: string | null;
  buttonStyle?: string | null;
  borderRadius?: string | null;
  font?: string | null;
  backgroundType?: string | null;
  customBackground?: string | null;
  buttonShadow?: string | null;
  socialPosition?: string | null;
  bgOverlayOpacity?: number | null;
  cardStyle?: string | null;
  layoutMode?: string | null;
  servicesCount?: number;
}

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
        {activeLinks.length > 0 ? (
          layoutMode === "BENTO_2D" ? (
            <div className="w-full grid grid-cols-2 auto-rows-[88px] grid-flow-dense gap-2 my-2">
              {activeLinks.map((link) => (
                <PhoneBentoLinkCard
                  key={link.id}
                  link={{
                    ...link,
                    isActive: link.isActive !== false,
                    position: link.position ?? 0,
                  }}
                  themeKey={themeKey || undefined}
                  buttonStyle={buttonStyle}
                  borderRadius={borderRadius}
                  accentColor={accentColor}
                  buttonShadow={buttonShadow}
                />
              ))}
            </div>
          ) : (
            <div className="w-full flex flex-col gap-2.5 my-2">
              {activeLinks.map((link) => (
                <PhoneInteractiveLink
                  key={link.id}
                  link={{ ...link, type: link.type || undefined }}
                  buttonClass={`${resolvedRadius} ${styles.buttonClass}`}
                  baseStyleProps={styles.buttonStyleProps}
                />
              ))}
            </div>
          )
        ) : (
          <div className="w-full text-center py-6 px-4 rounded-xl bg-surface-container-low/60 border border-dashed border-outline-variant/40 my-2">
            <p className="text-xs text-on-surface-variant font-medium">
              لا توجد روابط منشورة حالياً
            </p>
          </div>
        )}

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
