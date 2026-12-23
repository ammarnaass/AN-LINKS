"use client";

import React from "react";
import Image from "next/image";
import { MapPin, QrCode, Share2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { ProfileBadgeRenderer } from "../ProfileBadgeRenderer";

interface PhoneProfileHeaderProps {
  displayName?: string;
  username?: string;
  bio?: string | null;
  avatarUrl?: string | null;
  location?: string | null;
  initialLetter: string;
  frameClass: string;
  frameStyle: React.CSSProperties;
  avatarShadowClass?: string;
  badgeEnabled?: boolean | null;
  badgeShape?: string | null;
  badgeSize?: string | null;
  badgeColor?: string | null;
  badgeIcon?: string | null;
  accentColor?: string | null;
  textPrimaryClass: string;
  textSecondaryClass: string;
  displayNameStyle?: React.CSSProperties;
  bioStyle?: React.CSSProperties;
  bioLineHeightClass?: string;
  headerContainerAlignClass?: string;
  headerTextAlignClass?: string;
  showShareQr?: boolean;
  showLinksCount?: boolean;
  linksCount?: number;
  onFocus?: () => void;
}

export function PhoneProfileHeader({
  displayName,
  username,
  bio,
  avatarUrl,
  location,
  initialLetter,
  frameClass,
  frameStyle,
  avatarShadowClass = "shadow-lg",
  badgeEnabled = true,
  badgeShape,
  badgeSize,
  badgeColor,
  badgeIcon,
  accentColor,
  textPrimaryClass,
  textSecondaryClass,
  displayNameStyle,
  bioStyle,
  bioLineHeightClass = "leading-relaxed",
  headerContainerAlignClass = "items-center text-center",
  headerTextAlignClass = "text-center justify-center",
  showShareQr = true,
  showLinksCount = true,
  linksCount = 0,
  onFocus,
}: PhoneProfileHeaderProps) {
  const { t } = useTranslation();
  const resolvedName = displayName || username || t("appearance.creatorFallback");

  return (
    <div onClick={onFocus} className={`flex flex-col w-full cursor-pointer ${headerContainerAlignClass}`}>
      <div className="w-full flex items-center justify-between mb-2 px-0.5">
        {showShareQr ? (
          <span className="w-6 h-6 rounded-full bg-surface-container-high/80 text-on-surface flex items-center justify-center border border-white/10">
            <QrCode className="w-3 h-3" />
          </span>
        ) : (
          <span className="w-6" />
        )}
        <span className="text-[9px] font-semibold px-2 py-0.5 rounded-full bg-surface-container-high/80 border border-outline-variant/20 text-primary">
          {t("bio.availableForCollab")}
        </span>
        <span className="w-6 h-6 rounded-full bg-surface-container-high/80 text-on-surface flex items-center justify-center border border-white/10">
          <Share2 className="w-3 h-3" />
        </span>
      </div>

      <div className="relative mb-2.5">
        <div
          className={`w-20 h-20 bg-surface-container-high flex items-center justify-center ${avatarShadowClass} ${frameClass}`}
          style={frameStyle}
        >
          {avatarUrl ? (
            <Image
              unoptimized
              width={80}
              height={80}
              src={avatarUrl}
              alt={resolvedName}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-primary/20 text-primary border border-primary/30 flex items-center justify-center font-bold text-2xl select-none">
              {initialLetter}
            </div>
          )}
        </div>
      </div>

      <h3
        style={displayNameStyle}
        className={`font-bold text-base flex items-center gap-1.5 mb-0.5 ${headerTextAlignClass} ${displayNameStyle?.color ? "" : textPrimaryClass}`}
      >
        <span>{resolvedName}</span>
        <ProfileBadgeRenderer
          enabled={badgeEnabled}
          shape={badgeShape}
          size={badgeSize}
          color={badgeColor}
          icon={badgeIcon}
          fallbackAccent={accentColor || "#10b981"}
        />
      </h3>

      <div className={`flex flex-wrap items-center gap-1.5 mb-1 ${headerTextAlignClass}`}>
        {username && (
          <p className={`text-[11px] font-semibold ${displayNameStyle?.color ? "opacity-80" : textSecondaryClass}`} style={bioStyle} dir="ltr">
            @{username}
          </p>
        )}
        {showLinksCount && (
          <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-primary/15 text-primary font-bold">
            {linksCount} {t("appearance.phoneLinksStat")}
          </span>
        )}
      </div>

      {location && (
        <span className="text-[11px] text-outline flex items-center gap-1 mb-1.5">
          <MapPin className="w-3 h-3 text-red-400" />
          <span>{location}</span>
        </span>
      )}
      {bio && (
        <p
          style={bioStyle}
          className={`text-xs max-w-[240px] mb-2.5 ${bioLineHeightClass} ${bioStyle?.color ? "" : textSecondaryClass}`}
        >
          {bio}
        </p>
      )}
    </div>
  );
}
