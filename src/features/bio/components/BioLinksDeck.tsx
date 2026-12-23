"use client";

import React from "react";
import { LinkButton } from "./LinkButton";
import { BentoLinkCard } from "./BentoLinkCard";
import { useTranslation } from "@/shared/i18n";
import { resolveAppearanceConfig } from "@/shared/utils/appearance-config.schema";
import { computeAppearanceStyles } from "@/shared/utils/appearance-styles.resolver";
import { LinkItem, ProfileData } from "../types/bio.types";

interface BioLinksDeckProps {
  links: LinkItem[];
  profile: ProfileData;
  buttonClass: string;
  isPreview: boolean;
}

export function BioLinksDeck({
  links,
  profile,
  buttonClass,
  isPreview,
}: BioLinksDeckProps) {
  const { t } = useTranslation();
  const isBento2d = profile.layoutMode === "BENTO_2D";
  const cfg = resolveAppearanceConfig(profile.appearanceConfig);
  const computed = computeAppearanceStyles(cfg, profile.accentColor);
  const enhancedButtonClass = `${buttonClass} ${computed.buttonHoverClass}`.trim();

  if (links.length === 0) {
    return (
      <nav aria-label={t("bio.linksNavLabel", { name: profile.displayName })} className="w-full my-4">
        <div className="text-center py-6 px-4 rounded-xl bg-surface-container-low border border-dashed border-outline-variant/40">
          <p className="text-xs text-on-surface-variant font-medium">{t("bio.noLinksYet")}</p>
        </div>
      </nav>
    );
  }

  return (
    <nav
      aria-label={t("bio.linksNavLabel", { name: profile.displayName })}
      data-layout-mode={isBento2d ? "BENTO_2D" : "LIST"}
      className={
        isBento2d
          ? "w-full grid grid-cols-2 sm:grid-cols-4 auto-rows-[112px] grid-flow-dense gap-3 my-2"
          : "w-full flex flex-col my-2"
      }
      style={isBento2d ? undefined : computed.linksGapStyle}
    >
      {links.map((link) =>
        isBento2d ? (
          <BentoLinkCard
            key={link.id}
            link={link}
            themeKey={profile.themeKey || undefined}
            buttonStyle={profile.buttonStyle}
            borderRadius={profile.borderRadius}
            accentColor={profile.accentColor}
            buttonShadow={profile.buttonShadow}
            buttonClass={enhancedButtonClass}
            baseStyleProps={computed.buttonStyleOverride}
            isPreview={isPreview}
          />
        ) : (
          <LinkButton
            key={link.id}
            link={link}
            themeKey={profile.themeKey || undefined}
            buttonStyle={profile.buttonStyle}
            borderRadius={profile.borderRadius}
            accentColor={profile.accentColor}
            buttonShadow={profile.buttonShadow}
            buttonClass={enhancedButtonClass}
            buttonHeightClass={computed.buttonHeightClass}
            buttonAlignClass={computed.buttonAlignClass}
            baseStyleProps={computed.buttonStyleOverride}
            isPreview={isPreview}
          />
        )
      )}
    </nav>
  );
}
