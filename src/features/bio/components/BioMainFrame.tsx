"use client";

import React, { useState, useEffect } from "react";
import { useTranslation } from "@/shared/i18n";
import type { ResolvedThemeStyles } from "@/features/appearance";
import type { ConsultationServiceItem } from "@/features/appointments";
import type { ProfileData, SocialItem, LinkItem, DigitalProductItem, StoreGatewayOption } from "../types/bio.types";
import { ProfileCard } from "./ProfileCard";
import { SocialIconsRow } from "./SocialIconsRow";
import { BioLinksDeck } from "./BioLinksDeck";
import { BioDigitalStoreCard } from "./BioDigitalStoreCard";
import { BioBookingCard } from "./booking/BioBookingCard";
import { BioNewsletterCard } from "./BioNewsletterCard";
import { BioFooter } from "./BioFooter";

export interface BioMainFrameProps {
  profile: ProfileData;
  username: string;
  links: LinkItem[];
  socials: SocialItem[];
  products: DigitalProductItem[];
  storeGateways?: StoreGatewayOption[];
  services?: ConsultationServiceItem[];
  styles: ResolvedThemeStyles;
  socialPosition: string;
  allowRemoveBranding: boolean;
  isPreview: boolean;
  onOpenQr: () => void;
  onOpenReport: () => void;
}

/** Primary themed card container rendering profile, links, store, bookings, newsletter, and footer. */
export function BioMainFrame({
  profile, username, links, socials, products, storeGateways, services = [],
  styles, socialPosition, allowRemoveBranding, isPreview, onOpenQr, onOpenReport,
}: BioMainFrameProps) {
  const { t } = useTranslation();
  const [isNfcVisit, setIsNfcVisit] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get("source") === "nfc") setIsNfcVisit(true);
    }
  }, []);

  const frameMaxWidth = profile.layoutMode === "BENTO_2D" && !isPreview ? "max-w-[680px]" : "max-w-[460px]";

  return (
    <div className={`relative w-full ${frameMaxWidth} ${styles.cardClass} rounded-2xl p-5 sm:p-7 flex flex-col items-center z-10 my-4 transition-all duration-300 ${styles.fontClass}`}>
      {isNfcVisit && (
        <div className="mb-4 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-bold shadow-lg animate-in fade-in slide-in-from-top-3 duration-500">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>{t("bio.nfcVisitBanner")}</span>
        </div>
      )}
      <ProfileCard
        displayName={profile.displayName} username={username} bio={profile.bio} location={profile.location}
        avatarUrl={profile.avatarUrl} themeKey={profile.themeKey || undefined} accentColor={profile.accentColor}
        avatarFrameShape={profile.avatarFrameShape} avatarBorderWidth={profile.avatarBorderWidth} avatarBorderColor={profile.avatarBorderColor}
        badgeEnabled={profile.badgeEnabled} badgeShape={profile.badgeShape} badgeSize={profile.badgeSize}
        badgeColor={profile.badgeColor} badgeIcon={profile.badgeIcon} socials={socials} linksCount={links.length}
        isPreview={isPreview} socialPosition={socialPosition}
        textPrimaryClass={styles.textPrimaryClass} textSecondaryClass={styles.textSecondaryClass}
        socialIconClass={styles.socialIconClass} onOpenQr={onOpenQr}
      />

      <BioLinksDeck links={links} profile={profile} buttonClass={styles.buttonClass} isPreview={isPreview} />

      <BioDigitalStoreCard username={username} products={products} storeGateways={storeGateways} accentColor={profile.accentColor} isPreview={isPreview} />

      <BioBookingCard username={username} services={services} creatorTimezone={profile.timezone || "Asia/Riyadh"} accentColor={profile.accentColor} isPreview={isPreview} />

      {profile.newsletterEnabled !== false && (
        <BioNewsletterCard
          username={username} displayName={profile.displayName} accentColor={profile.accentColor || undefined}
          buttonClass={styles.buttonClass} isPreview={isPreview} title={profile.newsletterTitle}
          subtitle={profile.newsletterSubtitle} buttonText={profile.newsletterButtonText}
        />
      )}

      {socialPosition === "bottom" && (
        <SocialIconsRow
          socials={socials}
          isPreview={isPreview}
          socialIconClass={styles.socialIconClass}
          className="flex flex-wrap items-center justify-center gap-2.5 mb-6 w-full"
        />
      )}

      <BioFooter isPreview={isPreview} onOpenReport={onOpenReport} allowRemoveBranding={allowRemoveBranding} />
    </div>
  );
}
