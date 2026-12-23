"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import { THEMES } from "@/features/appearance";
import type { ResolvedSocialBarStyles } from "@/shared/utils/appearance-social-styles";
import type { SocialItem } from "../types/bio.types";
import { SocialIconsRow } from "./SocialIconsRow";
import { ProfileActionBar } from "./profile/ProfileActionBar";
import { ProfileStatsBar } from "./profile/ProfileStatsBar";
import { ProfileAvatar } from "./profile/ProfileAvatar";
import { ProfileDetails } from "./profile/ProfileDetails";

export type { SocialItem };

export interface ProfileCardProps {
  displayName: string;
  username: string;
  bio?: string | null;
  location?: string | null;
  avatarUrl?: string | null;
  themeKey?: string;
  accentColor?: string | null;
  avatarFrameShape?: string | null;
  avatarBorderWidth?: string | null;
  avatarBorderColor?: string | null;
  badgeEnabled?: boolean | null;
  badgeShape?: string | null;
  badgeSize?: string | null;
  badgeColor?: string | null;
  badgeIcon?: string | null;
  socials?: SocialItem[];
  linksCount?: number;
  isPreview?: boolean;
  socialPosition?: string | null;
  textPrimaryClass?: string;
  textSecondaryClass?: string;
  socialIconClass?: string;
  avatarSize?: number;
  avatarShadowClass?: string;
  avatarGlow?: boolean;
  displayNameStyle?: React.CSSProperties;
  bioStyle?: React.CSSProperties;
  bioLineHeightClass?: string;
  headerContainerAlignClass?: string;
  headerTextAlignClass?: string;
  showShareQr?: boolean;
  socialStyles?: ResolvedSocialBarStyles;
  onOpenQr?: () => void;
  onOpenShare?: () => void;
}

function resolveProfileTheme(
  themeKey?: string,
  textPrimaryClass?: string,
  textSecondaryClass?: string,
  socialIconClass?: string
) {
  const theme = THEMES[themeKey || "layanDark"] || THEMES.layanDark;
  return {
    primaryText: textPrimaryClass || theme.textPrimary,
    secondaryText: textSecondaryClass || theme.textSecondary,
    iconClass: socialIconClass || theme.socialIconClass,
  };
}

export function ProfileCard({
  displayName,
  username,
  bio,
  location,
  avatarUrl,
  themeKey = "layanDark",
  accentColor,
  avatarFrameShape,
  avatarBorderWidth,
  avatarBorderColor,
  badgeEnabled = true,
  badgeShape,
  badgeSize,
  badgeColor,
  badgeIcon,
  socials = [],
  linksCount,
  isPreview = false,
  socialPosition = "top",
  textPrimaryClass,
  textSecondaryClass,
  socialIconClass,
  avatarSize,
  avatarShadowClass,
  avatarGlow,
  displayNameStyle,
  bioStyle,
  bioLineHeightClass,
  headerContainerAlignClass = "items-center text-center",
  headerTextAlignClass = "text-center justify-center",
  showShareQr = true,
  socialStyles,
  onOpenQr,
  onOpenShare,
}: ProfileCardProps) {
  const { locale } = useTranslation();
  const { primaryText, secondaryText, iconClass } =
    resolveProfileTheme(themeKey, textPrimaryClass, textSecondaryClass, socialIconClass);
  const fallbackInitial = locale === "ar" ? "ر" : "A";
  const initialLetter = (displayName?.trim()?.charAt(0) || username?.trim()?.charAt(0) || fallbackInitial).toUpperCase();

  return (
    <div className={`flex flex-col w-full ${headerContainerAlignClass}`}>
      <ProfileActionBar username={username} displayName={displayName} showQr={showShareQr} onOpenQr={onOpenQr} onOpenShare={onOpenShare} />
      <ProfileAvatar
        avatarUrl={avatarUrl}
        displayName={displayName}
        initialLetter={initialLetter}
        avatarFrameShape={avatarFrameShape}
        avatarBorderWidth={avatarBorderWidth}
        avatarBorderColor={avatarBorderColor}
        accentColor={accentColor}
        avatarSize={avatarSize}
        avatarShadowClass={avatarShadowClass}
        avatarGlow={avatarGlow}
      />
      <ProfileDetails
        displayName={displayName}
        username={username}
        bio={bio}
        location={location}
        primaryText={primaryText}
        secondaryText={secondaryText}
        badgeEnabled={badgeEnabled}
        badgeShape={badgeShape}
        badgeSize={badgeSize}
        badgeColor={badgeColor}
        badgeIcon={badgeIcon}
        accentColor={accentColor}
        displayNameStyle={displayNameStyle}
        bioStyle={bioStyle}
        bioLineHeightClass={bioLineHeightClass}
        headerContainerAlignClass={headerContainerAlignClass}
        headerTextAlignClass={headerTextAlignClass}
      />
      <ProfileStatsBar linksCount={linksCount} socialsCount={socials.length} />
      {socialPosition !== "bottom" && (
        <SocialIconsRow socials={socials} isPreview={isPreview} socialIconClass={iconClass} socialStyles={socialStyles} />
      )}
    </div>
  );
}
