"use client";

import React, { useState } from "react";
import { Smartphone, ExternalLink } from "lucide-react";
import { PhoneMockup } from "@/shared/ui/phone/PhoneMockup";
import { useTranslation } from "@/shared/i18n";
import { toPhoneMockupProps } from "@/features/dashboard";
import { AppearanceHeader } from "./AppearanceHeader";
import { ThemeCustomizer } from "./ThemeCustomizer";
import { MobilePhoneDrawer } from "./MobilePhoneDrawer";
import { useAppearanceAutosave } from "../hooks/useAppearanceAutosave";

/** Interactive appearance customization workspace with sticky live phone mockup. */
export function AppearanceWorkspace() {
  const { t } = useTranslation();
  const [showMobilePreview, setShowMobilePreview] = useState(false);
  const {
    preview,
    customizerProfile,
    isSaving,
    savedSuccess,
    saveError,
    lastAutoSaved,
    handleManualSave,
    handleProfileChange,
  } = useAppearanceAutosave();

  return (
    <div className="space-y-6">
      <AppearanceHeader
        username={preview.username}
        lastAutoSaved={lastAutoSaved}
        isSaving={isSaving}
        savedSuccess={savedSuccess}
        onManualSave={handleManualSave}
        onToggleMobilePreview={() => setShowMobilePreview(!showMobilePreview)}
      />

      {saveError && (
        <div className="p-3 rounded-xl bg-error/10 border border-error/30 text-error text-xs font-bold">
          {saveError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7">
          <ThemeCustomizer profile={customizerProfile} onProfileChange={handleProfileChange} />
        </div>

        <div className="hidden lg:flex lg:col-span-5 justify-center sticky top-24">
          <div className="flex flex-col items-center">
            <div className="w-full max-w-[340px] mb-3 flex items-center justify-between px-2 text-xs">
              <div className="flex items-center gap-1.5 font-medium text-on-surface-variant">
                <Smartphone className="w-4 h-4 text-primary" />
                <span>{t("appearance.livePreview")}</span>
                <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
              </div>
              <a href={`/${preview.username}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-primary hover:underline font-semibold transition">
                <span>{t("appearance.visitPage")}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            <PhoneMockup showFloatingCards={false} {...toPhoneMockupProps(preview)} />
          </div>
        </div>
      </div>

      <MobilePhoneDrawer isOpen={showMobilePreview} onClose={() => setShowMobilePreview(false)} preview={preview} />
    </div>
  );
}
