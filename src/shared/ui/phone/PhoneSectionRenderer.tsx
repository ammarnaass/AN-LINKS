"use client";

import React from "react";
import type { AppearanceConfig, BioSectionKey } from "@/shared/types/appearance-config.types";
import type { ComputedAppearanceStyles } from "@/shared/utils/appearance-styles.resolver";
import { PhoneLinksSection } from "./PhoneLinksSection";
import { PhoneBookingsBadge } from "./PhoneBookingsBadge";
import { PhoneStorePreviewCard } from "./PhoneStorePreviewCard";
import { PhoneNewsletterPreviewCard } from "./PhoneNewsletterPreviewCard";
import type { PhoneScreenContentProps } from "./phone-screen.types";

interface PhoneSectionRendererProps {
  effectiveSections: BioSectionKey[];
  socialBar: React.ReactNode;
  activeLinks: NonNullable<PhoneScreenContentProps["links"]>;
  cfg: AppearanceConfig;
  computed: ComputedAppearanceStyles;
  layoutMode?: string | null;
  themeKey?: string | null;
  buttonStyle?: string | null;
  borderRadius?: string | null;
  accentColor?: string | null;
  buttonShadow?: string | null;
  resolvedRadius: string;
  buttonClass: string;
  productsCount?: number;
  previewProducts?: PhoneScreenContentProps["previewProducts"];
  servicesCount?: number;
  newsletterEnabled?: boolean | null;
  newsletterTitle?: string | null;
  onFocusSection?: PhoneScreenContentProps["onFocusSection"];
}

export function PhoneSectionRenderer({
  effectiveSections,
  socialBar,
  activeLinks,
  cfg,
  computed,
  layoutMode,
  themeKey,
  buttonStyle,
  borderRadius,
  accentColor,
  buttonShadow,
  resolvedRadius,
  buttonClass,
  productsCount,
  previewProducts,
  servicesCount,
  newsletterEnabled,
  newsletterTitle,
  onFocusSection,
}: PhoneSectionRendererProps) {
  return (
    <>
      {effectiveSections.map((section) => {
        if (section === "socials") return <React.Fragment key={section}>{socialBar}</React.Fragment>;
        if (section === "links") {
          return (
            <PhoneLinksSection
              key={section}
              activeLinks={activeLinks}
              layoutMode={layoutMode}
              themeKey={themeKey}
              buttonStyle={buttonStyle}
              borderRadius={borderRadius}
              accentColor={accentColor}
              buttonShadow={buttonShadow}
              resolvedRadius={resolvedRadius}
              buttonClass={buttonClass}
              buttonStyleProps={computed.buttonStyleOverride}
              gapStyle={computed.linksGapStyle}
              buttonHoverClass={computed.buttonHoverClass}
              buttonHeightClass={computed.buttonHeightClass}
              buttonAlignClass={computed.buttonAlignClass}
              onFocus={() => onFocusSection?.("buttons")}
            />
          );
        }
        if (section === "store" && cfg.showStore) {
          return (
            <PhoneStorePreviewCard
              key={section}
              productsCount={productsCount}
              previewProducts={previewProducts}
              storeStyle={cfg.storeStyle}
              accentColor={accentColor}
              onFocus={() => onFocusSection?.("sections")}
            />
          );
        }
        if (section === "booking" && cfg.showBooking) {
          return (
            <PhoneBookingsBadge
              key={section}
              servicesCount={servicesCount}
              bookingStyle={cfg.bookingStyle}
              accentColor={accentColor}
              onFocus={() => onFocusSection?.("sections")}
            />
          );
        }
        if (section === "newsletter" && cfg.showNewsletter) {
          return (
            <PhoneNewsletterPreviewCard
              key={section}
              newsletterEnabled={newsletterEnabled}
              newsletterTitle={newsletterTitle}
              newsletterStyle={cfg.newsletterStyle}
              accentColor={accentColor}
              onFocus={() => onFocusSection?.("sections")}
            />
          );
        }
        return null;
      })}
    </>
  );
}
