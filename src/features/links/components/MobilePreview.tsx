"use client";

import React, { useState } from "react";
import type { ProfileData } from "@/shared/types/theme-profile.types";
import { LinkData, SocialItem } from "../types/links.types";
import { QrShareModal } from "@/shared/ui";
import { PhoneMockup, PhoneFinish, PhonePreviewMode } from "@/shared/ui/phone/PhoneMockup";
import { mapLinksToPhonePreview } from "@/shared/ui/phone/phone-mappers";
import { MobilePreviewControls } from "./MobilePreviewControls";

interface MobilePreviewProps {
  profile: ProfileData;
  username: string;
  links: LinkData[];
  socials: SocialItem[];
  servicesCount?: number;
}

export function MobilePreview({ profile, username, links, socials, servicesCount = 0 }: MobilePreviewProps) {
  const [finish, setFinish] = useState<PhoneFinish>("titanium");
  const [mode, setMode] = useState<PhonePreviewMode>("simulator");
  const [refreshKey, setRefreshKey] = useState(0);
  const [isQrOpen, setIsQrOpen] = useState(false);

  const publicUrl = `/${username}`;

  return (
    <div className="flex flex-col items-center sticky top-20 select-none">
      <MobilePreviewControls
        mode={mode}
        onModeChange={setMode}
        finish={finish}
        onFinishChange={setFinish}
        publicUrl={publicUrl}
        onOpenQr={() => setIsQrOpen(true)}
        onRefresh={() => setRefreshKey((k) => k + 1)}
      />

      <PhoneMockup
        key={mode === "simulator" ? `sim-${refreshKey}` : undefined}
        showFloatingCards={false}
        finish={finish}
        mode={mode}
        refreshKey={refreshKey}
        username={username}
        displayName={profile.displayName}
        bio={profile.bio}
        location={profile.location}
        avatarUrl={profile.avatarUrl}
        themeKey={profile.themeKey}
        accentColor={profile.accentColor}
        buttonStyle={(profile.buttonStyle as "filled" | "outline" | "glass" | "pill" | "gradient") || "filled"}
        buttonShadow={profile.buttonShadow}
        borderRadius={(profile.borderRadius as "rounded-none" | "rounded-md" | "rounded-xl" | "rounded-full") || "rounded-xl"}
        font={profile.font || "Cairo"}
        cardStyle={profile.cardStyle}
        bgOverlayOpacity={profile.bgOverlayOpacity}
        backgroundType={profile.backgroundType}
        customBackground={profile.customBackground}
        socialPosition={profile.socialPosition}
        avatarFrameShape={profile.avatarFrameShape}
        avatarBorderWidth={profile.avatarBorderWidth}
        avatarBorderColor={profile.avatarBorderColor}
        badgeEnabled={profile.badgeEnabled}
        badgeShape={profile.badgeShape}
        badgeSize={profile.badgeSize}
        badgeColor={profile.badgeColor}
        badgeIcon={profile.badgeIcon}
        servicesCount={servicesCount}
        layoutMode={profile.layoutMode}
        links={mapLinksToPhonePreview(links)}
        socials={socials.map((s, idx) => ({
          network: s.network,
          url: s.url,
          position: s.position ?? idx,
        }))}
      />

      <QrShareModal
        isOpen={isQrOpen}
        onClose={() => setIsQrOpen(false)}
        username={username}
        displayName={profile.displayName}
      />
    </div>
  );
}
