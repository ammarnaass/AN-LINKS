"use client";

import React from "react";
import { SocialIcons } from "../SocialIcons";
import type { ResolvedSocialBarStyles } from "@/shared/utils/appearance-social-styles";

interface PhoneSocialsBarProps {
  socials: Array<{ network: string; url: string; position?: number }>;
  socialIconClass?: string;
  socialStyles: ResolvedSocialBarStyles;
  onFocus?: () => void;
}

export function PhoneSocialsBar({
  socials,
  socialIconClass = "text-on-surface-variant",
  socialStyles,
  onFocus,
}: PhoneSocialsBarProps) {
  if (!socials || socials.length === 0) return null;

  return (
    <div
      onClick={onFocus}
      role={onFocus ? "button" : undefined}
      tabIndex={onFocus ? 0 : undefined}
      className="flex items-center justify-center flex-wrap gap-2 my-2 p-2 bg-surface-container/70 rounded-2xl border border-white/5 cursor-pointer"
    >
      {socials.map((s, idx) => (
        <span
          key={`${s.network}-${idx}`}
          style={socialStyles.getItemStyle(s.network)}
          className={`${socialStyles.phoneBoxClass} ${socialStyles.shapeClass} flex items-center justify-center border border-white/10 transition ${socialStyles.colorMode === "theme" ? socialIconClass : ""}`}
        >
          <SocialIcons network={s.network} className={socialStyles.phoneIconClass} />
        </span>
      ))}
    </div>
  );
}
