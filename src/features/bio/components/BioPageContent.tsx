"use client";

import React, { useState } from "react";
import { ReportModal } from "./ReportModal";
import { QrShareModal } from "./QrShareModal";
import { TrackingPixels } from "./TrackingPixels";
import { BioOwnerBar } from "./BioOwnerBar";
import { BioMainFrame } from "./BioMainFrame";
import { useTranslation } from "@/shared/i18n";
import { resolveThemeStyles } from "@/features/appearance";
import { resolveAppearanceConfig } from "@/shared/utils/appearance-config.schema";
import { computeAppearanceStyles, hexToRgba } from "@/shared/utils/appearance-styles.resolver";
import { ProfileData, SocialItem, LinkItem, DigitalProductItem, StoreGatewayOption } from "../types/bio.types";
import { usePageBeacon } from "../hooks/usePageBeacon";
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

function BioAmbientGlows({ color }: { color: string | null }) {
  if (!color) return null;
  return (
    <>
      <div
        className="absolute -top-32 end-1/4 w-80 h-80 rounded-full blur-[110px] pointer-events-none"
        style={{ backgroundColor: hexToRgba(color, 14) }}
      />
      <div
        className="absolute top-1/3 -start-20 w-72 h-72 rounded-full blur-[100px] pointer-events-none"
        style={{ backgroundColor: hexToRgba(color, 10) }}
      />
      <div
        className="absolute bottom-16 end-10 w-96 h-96 rounded-full blur-[120px] pointer-events-none"
        style={{ backgroundColor: hexToRgba(color, 12) }}
      />
    </>
  );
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
  const appearanceConfig = resolveAppearanceConfig(profile.appearanceConfig);
  const computed = computeAppearanceStyles(
    appearanceConfig,
    profile.accentColor,
    profile.bgOverlayOpacity ?? 40,
    profile.backgroundType === "IMAGE" && Boolean(profile.customBackground)
  );
  const socialPosition = profile.socialPosition || "top";

  usePageBeacon(isPreview, username);

  return (
    <div
      className={`relative min-h-screen w-full flex flex-col transition-colors duration-300 overflow-x-hidden ${styles.colorModeClass}`}
      dir={direction}
    >
      <div
        className={`fixed inset-0 pointer-events-none z-0 ${styles.backgroundClass}`}
        style={{ ...styles.backgroundStyle, ...computed.bgFilterStyle }}
      />
      {computed.bgPatternStyle && (
        <div className="fixed inset-0 pointer-events-none z-0" style={computed.bgPatternStyle} />
      )}
      {!isPreview && <BioOwnerBar username={username} />}
      <div className="flex-1 w-full flex flex-col items-center justify-center p-3 sm:p-6 relative overflow-hidden z-10">
        <TrackingPixels profile={profile} isPreview={isPreview} />
        {(computed.overlayStyle || styles.overlayStyle) && (
          <div className="absolute inset-0 pointer-events-none z-0" style={computed.overlayStyle || styles.overlayStyle} />
        )}
        <BioAmbientGlows color={computed.ambientGlowColor} />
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
