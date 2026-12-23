"use client";

import React from "react";
import Image from "next/image";
import { getAvatarFrameStyles } from "@/features/appearance";
import { hexToRgba } from "@/shared/utils/appearance-contrast.utils";

/** Styled avatar frame with gradient glow and active presence ring. */
export function ProfileAvatar({
  avatarUrl,
  displayName,
  initialLetter,
  avatarFrameShape,
  avatarBorderWidth,
  avatarBorderColor,
  accentColor,
  avatarSize = 96,
  avatarShadowClass = "shadow-2xl",
  avatarGlow = false,
}: {
  avatarUrl?: string | null;
  displayName: string;
  initialLetter: string;
  avatarFrameShape?: string | null;
  avatarBorderWidth?: string | null;
  avatarBorderColor?: string | null;
  accentColor?: string | null;
  avatarSize?: number;
  avatarShadowClass?: string;
  avatarGlow?: boolean;
}) {
  const { containerClass, containerStyle } = getAvatarFrameStyles(
    avatarFrameShape || "circle",
    avatarBorderWidth || "2",
    avatarBorderColor,
    accentColor || "#4edea3"
  );
  const glowColor = accentColor || "#4edea3";

  return (
    <div className="relative mb-4 group">
      {avatarGlow && (
        <div
          className="absolute -inset-1.5 rounded-full opacity-70 blur-md group-hover:opacity-100 transition duration-500"
          style={{ backgroundColor: hexToRgba(glowColor, 35) }}
        />
      )}
      <div
        className={`relative bg-surface-container-high ${avatarShadowClass} flex items-center justify-center ${containerClass}`}
        style={{
          ...containerStyle,
          width: `${avatarSize}px`,
          height: `${avatarSize}px`,
          ...(avatarGlow ? { boxShadow: `0 0 28px ${hexToRgba(glowColor, 42)}` } : {}),
        }}
      >
        {avatarUrl ? (
          <Image
            unoptimized
            width={112}
            height={112}
            src={avatarUrl}
            alt={displayName}
            className="w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className="w-full h-full rounded-full bg-primary/20 text-primary border border-primary/30 flex items-center justify-center font-bold text-3xl sm:text-4xl select-none">
            {initialLetter}
          </div>
        )}
      </div>
      <span className="absolute bottom-1 start-1.5 w-5 h-5 bg-surface-container-lowest rounded-full flex items-center justify-center shadow-md">
        <span className="w-3.5 h-3.5 bg-primary rounded-full animate-pulse" />
      </span>
    </div>
  );
}
