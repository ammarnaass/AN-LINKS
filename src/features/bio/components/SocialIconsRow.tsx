"use client";

import React from "react";
import { getSocialIcon } from "@/shared/ui";
import { useTranslation } from "@/shared/i18n";
import type { ResolvedSocialBarStyles } from "@/shared/utils/appearance-social-styles";
import { SocialItem } from "../types/bio.types";

export interface SocialIconsRowProps {
  socials?: SocialItem[];
  isPreview?: boolean;
  socialIconClass?: string;
  socialStyles?: ResolvedSocialBarStyles;
  className?: string;
}

export function SocialIconsRow({
  socials = [],
  isPreview = false,
  socialIconClass = "",
  socialStyles,
  className = "flex flex-wrap items-center justify-center gap-2.5 mb-6",
}: SocialIconsRowProps) {
  const { t } = useTranslation();

  if (!socials || socials.length === 0) return null;

  const boxCls = socialStyles ? `${socialStyles.bioBoxClass} ${socialStyles.shapeClass}` : "w-10 h-10 rounded-full";
  const iconCls = socialStyles ? socialStyles.bioIconClass : "w-4 h-4";
  const useThemeColor = !socialStyles || socialStyles.colorMode === "theme";

  return (
    <div className={className}>
      {socials.map((social) => {
        const IconComponent = getSocialIcon(social.network);

        const content = (
          <div
            style={socialStyles?.getItemStyle(social.network)}
            className={`${boxCls} flex items-center justify-center transition-all duration-300 hover:-translate-y-1 hover:shadow-lg active:scale-95 shadow-sm border border-transparent ${useThemeColor ? socialIconClass : ""}`}
            title={social.network}
          >
            <IconComponent className={iconCls} />
          </div>
        );

        if (isPreview) {
          return <div key={social.id}>{content}</div>;
        }

        return (
          <a
            key={social.id}
            href={social.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t("bio.visitSocial", { network: social.network })}
          >
            {content}
          </a>
        );
      })}
    </div>
  );
}
