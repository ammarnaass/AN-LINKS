"use client";

import React, { useState } from "react";
import { AppearanceHeader } from "./AppearanceHeader";
import { AppearancePreviewStage } from "./AppearancePreviewStage";
import { MobilePhoneDrawer } from "./MobilePhoneDrawer";
import { StudioSectionKey, ThemeCustomizer } from "./ThemeCustomizer";
import { useAppearanceAutosave } from "../hooks/useAppearanceAutosave";

/** Interactive appearance customization workspace with sticky multi-viewport live preview. */
export function AppearanceWorkspace() {
  const [showMobilePreview, setShowMobilePreview] = useState(false);
  const [focusRequest, setFocusRequest] = useState<{ section: StudioSectionKey; nonce: number } | null>(null);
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

  const handleFocusSection = (section: StudioSectionKey) => {
    setFocusRequest({ section, nonce: Date.now() });
  };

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
          <ThemeCustomizer
            profile={customizerProfile}
            onProfileChange={handleProfileChange}
            allowRemoveBranding={Boolean(preview.allowRemoveBranding)}
            allowAiCopilot={Boolean(preview.allowAiCopilot)}
            focusRequest={focusRequest}
          />
        </div>

        <div className="hidden lg:flex lg:col-span-5 justify-center sticky top-24">
          <AppearancePreviewStage preview={preview} onFocusSection={handleFocusSection} />
        </div>
      </div>

      <MobilePhoneDrawer isOpen={showMobilePreview} onClose={() => setShowMobilePreview(false)} preview={preview} />
    </div>
  );
}
