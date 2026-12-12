"use client";

import React, { useState, useEffect } from "react";
import { ReportModal } from "./ReportModal";
import { QrShareModal } from "./QrShareModal";
import { TrackingPixels } from "./TrackingPixels";
import { BioOwnerBar } from "./BioOwnerBar";
import { BioMainFrame } from "./BioMainFrame";
import { useTranslation } from "@/shared/i18n";
import { resolveThemeStyles } from "@/features/appearance";
import { ProfileData, SocialItem, LinkItem, DigitalProductItem, StoreGatewayOption } from "../types/bio.types";
import { trackBioProfileView } from "../services/bio.client";
import { ConsultationServiceItem } from "@/features/appointments";
import { BioAiAgentWidget } from "./BioAiAgentWidget";

export type { ProfileData };

export interface BioPageContentProps {
  profile: ProfileData;
  username: string;
  links?: LinkItem[];
  socials?: SocialItem[];
  products?: DigitalProductItem[];
  storeGateways?: StoreGatewayOption[];
  services?: ConsultationServiceItem[];
  allowRemoveBranding?: boolean;
  allowAiCopilot?: boolean;
  isPreview?: boolean;
}

function BioAmbientGlows() {
  return (
    <>
      <div className="absolute -top-32 end-1/4 w-80 h-80 rounded-full bg-primary/10 blur-[110px] pointer-events-none" />
      <div className="absolute top-1/3 -start-20 w-72 h-72 rounded-full bg-tertiary/10 blur-[100px] pointer-events-none" />
      <div className="absolute bottom-16 end-10 w-96 h-96 rounded-full bg-secondary/15 blur-[120px] pointer-events-none" />
    </>
  );
}

function usePageBeacon(isPreview: boolean, username: string) {
  useEffect(() => {
    if (!isPreview && typeof window !== "undefined" && username) {
      if (navigator.sendBeacon) {
        navigator.sendBeacon(`/api/views/${encodeURIComponent(username)}`);
      } else {
        void trackBioProfileView(username);
      }
    }
  }, [isPreview, username]);
}

export function BioPageContent({
  profile,
  username,
  links = [],
  socials = [],
  products = [],
  storeGateways = [],
  services = [],
  allowRemoveBranding = false,
  allowAiCopilot = true,
  isPreview = false,
}: BioPageContentProps) {
  const [isQrOpen, setIsQrOpen] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const { direction } = useTranslation();
  const styles = resolveThemeStyles(profile);
  const socialPosition = profile.socialPosition || "top";

  usePageBeacon(isPreview, username);

  return (
    <div
      className={`min-h-screen w-full flex flex-col transition-colors duration-300 ${styles.colorModeClass} ${styles.backgroundClass}`}
      style={styles.backgroundStyle}
      dir={direction}
    >
      {!isPreview && <BioOwnerBar username={username} />}
      <div className="flex-1 w-full flex flex-col items-center justify-center p-3 sm:p-6 relative overflow-hidden">
        <TrackingPixels profile={profile} isPreview={isPreview} />
        {styles.overlayStyle && (
          <div className="absolute inset-0 pointer-events-none z-0" style={styles.overlayStyle} />
        )}
        <BioAmbientGlows />
        <BioMainFrame
          profile={profile}
          username={username}
          links={links}
          socials={socials}
          products={products}
          storeGateways={storeGateways}
          services={services}
          styles={styles}
          socialPosition={socialPosition}
          allowRemoveBranding={allowRemoveBranding}
          isPreview={isPreview}
          onOpenQr={() => setIsQrOpen(true)}
          onOpenReport={() => setIsReportOpen(true)}
        />
        <QrShareModal isOpen={isQrOpen} onClose={() => setIsQrOpen(false)} username={username} displayName={profile.displayName} />
        {!isPreview && <ReportModal isOpen={isReportOpen} onClose={() => setIsReportOpen(false)} username={username} />}
        {!isPreview && allowAiCopilot && (
          <BioAiAgentWidget
            username={username}
            displayName={profile.displayName}
            accentColor={profile.accentColor}
          />
        )}
      </div>
    </div>
  );
}
