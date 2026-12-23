"use client";

import React, { useState, useEffect } from "react";
import { useTranslation } from "@/shared/i18n";
import type { ResolvedThemeStyles } from "@/features/appearance";
import type { ConsultationServiceItem } from "@/features/appointments";
import { resolveAppearanceConfig } from "@/shared/utils/appearance-config.schema";
import { computeAppearanceStyles } from "@/shared/utils/appearance-styles.resolver";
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

/** Primary themed card container rendering profile, cover banner, ordered sections, and footer. */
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

  const cfg = resolveAppearanceConfig(profile.appearanceConfig);
  const computed = computeAppearanceStyles(
    cfg,
    profile.accentColor,
    profile.bgOverlayOpacity ?? 40,
    profile.backgroundType === "IMAGE" && Boolean(profile.customBackground)
  );

  const frameMaxWidth =
    profile.layoutMode === "BENTO_2D" && !isPreview
      ? `${Math.max(cfg.frameMaxWidth, 680)}px`
      : `${cfg.frameMaxWidth}px`;

  const hasExplicitOrder = Boolean(
    profile.appearanceConfig &&
      typeof profile.appearanceConfig === "object" &&
      Array.isArray((profile.appearanceConfig as { sectionOrder?: unknown }).sectionOrder)
  );
  const effectiveSections = hasExplicitOrder
    ? cfg.sectionOrder
    : socialPosition === "bottom"
      ? [...cfg.sectionOrder.filter((s) => s !== "socials"), "socials"]
      : ["socials", ...cfg.sectionOrder.filter((s) => s !== "socials")];

  const renderSection = (key: string) => {
    if (key === "links") {
      return (
        <BioLinksDeck
          key={key}
          links={links}
          profile={profile}
          buttonClass={styles.buttonClass}
          isPreview={isPreview}
        />
      );
    }
    if (key === "store" && cfg.showStore) {
      return (
        <BioDigitalStoreCard
          key={key}
          username={username}
          products={products}
          storeGateways={storeGateways}
          accentColor={profile.accentColor}
          isPreview={isPreview}
          styleMode={cfg.storeStyle}
        />
      );
    }
    if (key === "booking" && cfg.showBooking) {
      return (
        <BioBookingCard
          key={key}
          username={username}
          services={services}
          creatorTimezone={profile.timezone || "Asia/Riyadh"}
          accentColor={profile.accentColor}
          isPreview={isPreview}
          styleMode={cfg.bookingStyle}
        />
      );
    }
    if (key === "newsletter" && cfg.showNewsletter && profile.newsletterEnabled !== false) {
      return (
        <BioNewsletterCard
          key={key}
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
    if (key === "socials" && socials.length > 0) {
      return (
        <SocialIconsRow
          key={key}
          socials={socials}
          isPreview={isPreview}
          socialIconClass={styles.socialIconClass}
          socialStyles={computed.socialStyles}
          className="flex flex-wrap items-center justify-center gap-2.5 my-3 w-full"
        />
      );
    }
    return null;
  };

  return (
    <div
      className={`relative w-full overflow-hidden flex flex-col z-10 my-4 transition-all duration-300 ${styles.cardClass} ${computed.frameClassName} ${computed.densityGapClass} ${styles.fontClass} ${cfg.headerAlign === "start" ? "items-start" : "items-center"}`}
      style={{ ...computed.frameStyle, maxWidth: frameMaxWidth }}
    >
      {cfg.coverBannerUrl && (
        <div
          className="w-[calc(100%+4rem)] -mx-8 -mt-8 mb-2 overflow-hidden shrink-0"
          style={{ height: `${cfg.coverBannerHeight}px`, opacity: cfg.coverBannerOpacity / 100 }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={cfg.coverBannerUrl} alt="" className="w-full h-full object-cover" />
        </div>
      )}

      {isNfcVisit && (
        <div className="mb-2 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-bold shadow-lg animate-in fade-in slide-in-from-top-3 duration-500">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>{t("bio.nfcVisitBanner")}</span>
        </div>
      )}

      <ProfileCard
        displayName={profile.displayName}
        username={username}
        bio={cfg.showBio ? profile.bio : null}
        location={cfg.showLocation ? profile.location : null}
        avatarUrl={profile.avatarUrl}
        themeKey={profile.themeKey || undefined}
        accentColor={profile.accentColor}
        avatarFrameShape={profile.avatarFrameShape}
        avatarBorderWidth={profile.avatarBorderWidth}
        avatarBorderColor={profile.avatarBorderColor}
        avatarSize={cfg.avatarSize}
        avatarShadowClass={computed.avatarShadowClass}
        avatarGlow={cfg.avatarGlow}
        badgeEnabled={profile.badgeEnabled}
        badgeShape={profile.badgeShape}
        badgeSize={profile.badgeSize}
        badgeColor={profile.badgeColor}
        badgeIcon={profile.badgeIcon}
        socials={effectiveSections.includes("socials") ? [] : socials}
        linksCount={cfg.showLinksCount ? links.length : undefined}
        isPreview={isPreview}
        socialPosition={socialPosition}
        textPrimaryClass={styles.textPrimaryClass}
        textSecondaryClass={styles.textSecondaryClass}
        socialIconClass={styles.socialIconClass}
        socialStyles={computed.socialStyles}
        displayNameStyle={computed.displayNameStyle}
        bioStyle={computed.bioStyle}
        bioLineHeightClass={computed.bioLineHeightClass}
        headerContainerAlignClass={computed.headerContainerAlignClass}
        headerTextAlignClass={computed.headerTextAlignClass}
        showShareQr={cfg.showShareQr}
        onOpenQr={cfg.showShareQr ? onOpenQr : undefined}
      />

      {effectiveSections.map(renderSection)}

      <BioFooter
        isPreview={isPreview}
        onOpenReport={onOpenReport}
        allowRemoveBranding={allowRemoveBranding}
        showBranding={
          profile.appearanceConfig &&
          typeof profile.appearanceConfig === "object" &&
          typeof (profile.appearanceConfig as { showFooterBranding?: unknown }).showFooterBranding === "boolean"
            ? cfg.showFooterBranding
            : false
        }
        showReport={cfg.showFooterReport}
      />
    </div>
  );
}
