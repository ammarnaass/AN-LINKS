"use client";

import React from "react";
import Image from "next/image";
import { MapPin } from "lucide-react";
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
  badgeEnabled?: boolean | null;
  badgeShape?: string | null;
  badgeSize?: string | null;
  badgeColor?: string | null;
  badgeIcon?: string | null;
  accentColor?: string | null;
  textPrimaryClass: string;
  textSecondaryClass: string;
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
  badgeEnabled = true,
  badgeShape,
  badgeSize,
  badgeColor,
  badgeIcon,
  accentColor,
  textPrimaryClass,
  textSecondaryClass,
}: PhoneProfileHeaderProps) {
  return (
    <div className="flex flex-col items-center w-full">
      <div className="relative mb-3">
        <div
          className={`w-20 h-20 bg-surface-container-high shadow-lg flex items-center justify-center ${frameClass}`}
          style={frameStyle}
        >
          {avatarUrl ? (
            <Image
              unoptimized
              width={80}
              height={80}
              src={avatarUrl}
              alt={displayName || username || "المستخدم"}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-primary/20 text-primary border border-primary/30 flex items-center justify-center font-bold text-2xl select-none">
              {initialLetter}
            </div>
          )}
        </div>
      </div>

      <h3 className={`font-bold text-base flex items-center justify-center gap-1.5 mb-0.5 ${textPrimaryClass}`}>
        <span>{displayName || username || "مستخدم منصة AN LINKS"}</span>
        <ProfileBadgeRenderer
          enabled={badgeEnabled}
          shape={badgeShape}
          size={badgeSize}
          color={badgeColor}
          icon={badgeIcon}
          fallbackAccent={accentColor || "#10b981"}
        />
      </h3>
      {username && (
        <p className={`text-xs font-semibold mb-1 ${textSecondaryClass}`} dir="ltr">
          @{username}
        </p>
      )}
      {location && (
        <span className="text-[11px] text-outline flex items-center gap-1 mb-2">
          <MapPin className="w-3 h-3 text-red-400" />
          <span>{location}</span>
        </span>
      )}
      {bio && (
        <p className={`text-xs max-w-[240px] leading-relaxed mb-3 text-center ${textSecondaryClass}`}>
          {bio}
        </p>
      )}
    </div>
  );
}
