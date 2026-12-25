"use client";

import React from "react";
import type { ResolvedThemeStyles } from "@/features/appearance";
import type { ConsultationServiceItem } from "@/features/appointments";
import type { AppearanceConfig } from "@/shared/types/appearance-config.types";
import type { ComputedAppearanceStyles } from "@/shared/utils/appearance-styles.resolver";
import type { ProfileData, SocialItem, LinkItem, DigitalProductItem, StoreGatewayOption } from "../types/bio.types";
import { SocialIconsRow } from "./SocialIconsRow";
import { BioLinksDeck } from "./BioLinksDeck";
import { BioDigitalStoreCard } from "./BioDigitalStoreCard";
import { BioBookingCard } from "./booking/BioBookingCard";
import { BioNewsletterCard } from "./BioNewsletterCard";

interface BioSectionRendererProps {
  sectionKey: string;
  profile: ProfileData;
  username: string;
  links: LinkItem[];
  socials: SocialItem[];
  products: DigitalProductItem[];
  storeGateways?: StoreGatewayOption[];
  services: ConsultationServiceItem[];
  styles: ResolvedThemeStyles;
  cfg: AppearanceConfig;
  computed: ComputedAppearanceStyles;
  isPreview: boolean;
}

export function BioSectionRenderer({
  sectionKey,
  profile,
  username,
  links,
  socials,
  products,
  storeGateways,
  services,
  styles,
  cfg,
  computed,
  isPreview,
}: BioSectionRendererProps) {
  if (sectionKey === "links") {
    return (
      <BioLinksDeck
        links={links}
        profile={profile}
        buttonClass={styles.buttonClass}
        isPreview={isPreview}
      />
    );
  }
  if (sectionKey === "store" && cfg.showStore) {
    return (
      <BioDigitalStoreCard
        username={username}
        products={products}
        storeGateways={storeGateways}
        accentColor={profile.accentColor}
        isPreview={isPreview}
        styleMode={cfg.storeStyle}
      />
    );
  }
  if (sectionKey === "booking" && cfg.showBooking) {
    return (
      <BioBookingCard
        username={username}
        services={services}
        creatorTimezone={profile.timezone || "Asia/Riyadh"}
        accentColor={profile.accentColor}
        isPreview={isPreview}
        styleMode={cfg.bookingStyle}
      />
    );
  }
  if (sectionKey === "newsletter" && cfg.showNewsletter && profile.newsletterEnabled !== false) {
    return (
      <BioNewsletterCard
        username={username}
        displayName={profile.displayName}
        accentColor={profile.accentColor || undefined}
        buttonClass={styles.buttonClass}
        isPreview={isPreview}
        styleMode={cfg.newsletterStyle}
        title={profile.newsletterTitle}
        subtitle={profile.newsletterSubtitle}
        buttonText={profile.newsletterButtonText}
      />
    );
  }
  if (sectionKey === "socials" && socials.length > 0) {
    return (
      <SocialIconsRow
        socials={socials}
        isPreview={isPreview}
        socialIconClass={styles.socialIconClass}
        socialStyles={computed.socialStyles}
        className="flex flex-wrap items-center justify-center gap-2.5 my-3 w-full"
      />
    );
  }
  return null;
}
