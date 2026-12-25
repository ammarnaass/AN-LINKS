"use client";

import React from "react";
import { PhoneSectionRenderer } from "./PhoneSectionRenderer";
import { PhoneCoverBanner } from "./PhoneCoverBanner";
import { PhoneScreenProfileHeader } from "./PhoneScreenProfileHeader";
import type { PhoneScreenContentProps } from "./phone-screen.types";
import type { PhoneScreenModel } from "./phone-screen-model";

interface PhoneScreenCardProps {
  props: PhoneScreenContentProps;
  model: PhoneScreenModel;
  socialBar: React.ReactNode;
}

export function PhoneScreenCard({ props, model, socialBar }: PhoneScreenCardProps) {
  const { styles, cfg, computed, effectiveSections, activeLinks, resolvedRadius } = model;

  return (
    <div
      className={`relative z-10 w-full flex flex-col overflow-hidden transition-all duration-300 ${styles.cardClass} ${computed.frameClassName} ${computed.densityGapClass} ${computed.headerContainerAlignClass}`}
      style={{ ...computed.frameStyle, maxWidth: "100%" }}
    >
      {cfg.coverBannerUrl && (
        <PhoneCoverBanner
          url={cfg.coverBannerUrl}
          height={cfg.coverBannerHeight}
          opacity={cfg.coverBannerOpacity}
          onFocus={() => props.onFocusSection?.("identity")}
        />
      )}

      <PhoneScreenProfileHeader props={props} model={model} />

      {props.socialPosition !== "bottom" && !effectiveSections.includes("socials") && socialBar}

      <PhoneSectionRenderer
        effectiveSections={effectiveSections}
        socialBar={socialBar}
        activeLinks={activeLinks}
        cfg={cfg}
        computed={computed}
        layoutMode={props.layoutMode}
        themeKey={props.themeKey}
        buttonStyle={props.buttonStyle}
        borderRadius={props.borderRadius}
        accentColor={props.accentColor}
        buttonShadow={props.buttonShadow}
        resolvedRadius={resolvedRadius}
        buttonClass={styles.buttonClass}
        productsCount={props.productsCount}
        previewProducts={props.previewProducts}
        servicesCount={props.servicesCount}
        newsletterEnabled={props.newsletterEnabled}
        newsletterTitle={props.newsletterTitle}
        onFocusSection={props.onFocusSection}
      />
    </div>
  );
}
