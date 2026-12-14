"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import { THEMES } from "@/features/appearance";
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
  onOpenQr,
  onOpenShare,
}: ProfileCardProps) {
  const { locale } = useTranslation();
  const { primaryText, secondaryText, iconClass } =
    resolveProfileTheme(themeKey, textPrimaryClass, textSecondaryClass, socialIconClass);
  const fallbackInitial = locale === "ar" ? "ر" : "A";
  const initialLetter = (displayName?.trim()?.charAt(0) || username?.trim()?.charAt(0) || fallbackInitial).toUpperCase();

  return (
    <div className="flex flex-col items-center text-center w-full">
      <ProfileActionBar username={username} displayName={displayName} onOpenQr={onOpenQr} onOpenShare={onOpenShare} />
      <ProfileAvatar
        avatarUrl={avatarUrl}
        displayName={displayName}
        initialLetter={initialLetter}
        avatarFrameShape={avatarFrameShape}
        avatarBorderWidth={avatarBorderWidth}
        avatarBorderColor={avatarBorderColor}
        accentColor={accentColor}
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
      />
      <ProfileStatsBar linksCount={linksCount} socialsCount={socials.length} />
      {socialPosition !== "bottom" && (
        <SocialIconsRow socials={socials} isPreview={isPreview} socialIconClass={iconClass} />
      )}
    </div>
  );
}
