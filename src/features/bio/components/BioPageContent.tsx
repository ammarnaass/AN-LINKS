"use client";

import React, { useEffect, useState } from "react";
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
  const [overlayState, setOverlayState] = useState<Partial<ProfileData> & {
    links?: LinkItem[];
    socials?: SocialItem[];
    allowRemoveBranding?: boolean;
    allowAiCopilot?: boolean;
  } | null>(null);

  useEffect(() => {
    if (!isPreview || typeof window === "undefined") return;
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: "ANLINKS_PREVIEW_READY" }, window.location.origin);
    }
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      if (e.data?.type === "ANLINKS_PREVIEW_STATE" && e.data.payload && typeof e.data.payload === "object") {
        setOverlayState(e.data.payload);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [isPreview]);

  const effectiveProfile: ProfileData = overlayState ? { ...profile, ...overlayState } : profile;
  const effectiveLinks = overlayState?.links ?? links;
  const effectiveSocials = overlayState?.socials ?? socials;
  const effectiveRemoveBranding = overlayState?.allowRemoveBranding ?? allowRemoveBranding;
  const effectiveAiCopilot = overlayState?.allowAiCopilot ?? allowAiCopilot;

  const { direction } = useTranslation();
  const styles = resolveThemeStyles(effectiveProfile);
  const appearanceConfig = resolveAppearanceConfig(effectiveProfile.appearanceConfig);
  const computed = computeAppearanceStyles(
    appearanceConfig,
    effectiveProfile.accentColor,
    effectiveProfile.bgOverlayOpacity ?? 40,
    effectiveProfile.backgroundType === "IMAGE" && Boolean(effectiveProfile.customBackground)
  );
  const socialPosition = effectiveProfile.socialPosition || "top";

  usePageBeacon(isPreview, username);

  return (
    <div
      className={`relative min-h-screen w-full flex flex-col transition-colors duration-300 overflow-x-hidden ${styles.colorModeClass}`}
      dir={direction}
    >
      <div
        className={`fixed inset-0 pointer-events-none z-0 ${styles.backgroundClass}`}
        style={{
          ...styles.backgroundStyle,
          ...computed.bgFilterStyle,
          ...(effectiveProfile.backgroundType === "IMAGE" ? { backgroundSize: appearanceConfig.bgSize } : {}),
        }}
      />
      {computed.bgPatternStyle && (
        <div className="fixed inset-0 pointer-events-none z-0" style={computed.bgPatternStyle} />
      )}
      {!isPreview && <BioOwnerBar username={username} />}
      <div className="flex-1 w-full flex flex-col items-center justify-center p-3 sm:p-6 relative overflow-hidden z-10">
        <TrackingPixels profile={effectiveProfile} isPreview={isPreview} />
        {(computed.overlayStyle || styles.overlayStyle) && (
          <div className="absolute inset-0 pointer-events-none z-0" style={computed.overlayStyle || styles.overlayStyle} />
        )}
        <BioAmbientGlows color={computed.ambientGlowColor} />
        <BioMainFrame
          profile={effectiveProfile}
          username={username}
          links={effectiveLinks}
          socials={effectiveSocials}
          products={products}
          storeGateways={storeGateways}
          services={services}
          styles={styles}
          socialPosition={socialPosition}
          allowRemoveBranding={effectiveRemoveBranding}
          isPreview={isPreview}
          onOpenQr={() => setIsQrOpen(true)}
          onOpenReport={() => setIsReportOpen(true)}
        />
        <QrShareModal isOpen={isQrOpen} onClose={() => setIsQrOpen(false)} username={username} displayName={effectiveProfile.displayName} />
        {!isPreview && <ReportModal isOpen={isReportOpen} onClose={() => setIsReportOpen(false)} username={username} />}
        {effectiveAiCopilot && appearanceConfig.showAiCopilot && (
          <BioAiAgentWidget
            username={username}
            displayName={effectiveProfile.displayName}
            accentColor={effectiveProfile.accentColor}
            position={appearanceConfig.aiCopilotPosition}
          />
        )}
      </div>
    </div>
  );
}
