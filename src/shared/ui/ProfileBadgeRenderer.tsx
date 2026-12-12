"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import { getBadgeStyles, renderBadgeIconComponent } from "../utils/avatar-frame.utils";
import type { BadgeShape, BadgeSize } from "../types/theme-profile.types";

export interface ProfileBadgeRendererProps {
  enabled?: boolean | null;
  shape?: BadgeShape | string | null;
  size?: BadgeSize | string | null;
  color?: string | null;
  icon?: string | null;
  fallbackAccent?: string;
  className?: string;
}

export function ProfileBadgeRenderer({
  enabled = true,
  shape = "circle",
  size = "md",
  color,
  icon = "CheckCircle2",
  fallbackAccent = "#10b981",
  className = "",
}: ProfileBadgeRendererProps) {
  const { t } = useTranslation();
  if (enabled === false) return null;

  const { style, containerClass, iconPx } = getBadgeStyles(
    shape || "circle",
    size || "md",
    color,
    fallbackAccent
  );

  return (
    <span
      className={`${containerClass} ${className}`}
      style={style}
      title={t("bio.badgeTitle")}
      aria-label={t("bio.badgeTitle")}
    >
      {renderBadgeIconComponent(icon || "CheckCircle2", iconPx)}
    </span>
  );
}
