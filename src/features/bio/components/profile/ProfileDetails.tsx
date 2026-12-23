"use client";

import React from "react";
import { MapPin } from "lucide-react";
import { ProfileBadgeRenderer } from "./ProfileBadgeRenderer";

/** Display name, verified/custom badge, handle, location pill, and bio excerpt. */
export function ProfileDetails({
  displayName,
  username,
  bio,
  location,
  primaryText,
  secondaryText,
  badgeEnabled,
  badgeShape,
  badgeSize,
  badgeColor,
  badgeIcon,
  accentColor,
  displayNameStyle,
  bioStyle,
  bioLineHeightClass = "leading-relaxed",
  headerContainerAlignClass = "items-center text-center",
  headerTextAlignClass = "text-center justify-center",
}: {
  displayName: string;
  username: string;
  bio?: string | null;
  location?: string | null;
  primaryText: string;
  secondaryText: string;
  badgeEnabled?: boolean | null;
  badgeShape?: string | null;
  badgeSize?: string | null;
  badgeColor?: string | null;
  badgeIcon?: string | null;
  accentColor?: string | null;
  displayNameStyle?: React.CSSProperties;
  bioStyle?: React.CSSProperties;
  bioLineHeightClass?: string;
  headerContainerAlignClass?: string;
  headerTextAlignClass?: string;
}) {
  return (
    <div className={`flex flex-col w-full ${headerContainerAlignClass}`}>
      <div className={`flex items-center gap-2 mb-1 max-w-sm px-2 ${headerTextAlignClass}`}>
        <h1
          style={displayNameStyle}
          className={`text-xl sm:text-2xl font-bold tracking-tight ${displayNameStyle?.color ? "" : primaryText}`}
        >
          {displayName}
        </h1>
        <ProfileBadgeRenderer
          enabled={badgeEnabled}
          shape={badgeShape}
          size={badgeSize}
          color={badgeColor}
          icon={badgeIcon}
          fallbackAccent={accentColor || "#10b981"}
        />
      </div>

      <div className={`flex flex-wrap items-center gap-2 mb-3 ${headerTextAlignClass}`}>
        <span className="text-xs font-mono font-medium text-primary bg-primary/10 px-2.5 py-0.5 rounded-full dir-ltr" dir="ltr">
          @{username}
        </span>
        {location && (
          <span className="text-xs text-outline flex items-center gap-1">
            <MapPin className="w-3 h-3 text-red-400" />
            <span>{location}</span>
          </span>
        )}
      </div>

      {bio && (
        <p
          style={bioStyle}
          className={`text-xs sm:text-sm max-w-[380px] mb-5 ${bioLineHeightClass} ${bioStyle?.color ? "" : secondaryText}`}
        >
          {bio}
        </p>
      )}
    </div>
  );
}
