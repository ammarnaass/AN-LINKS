"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { ThemeCustomizer, AppearanceHeader, MobilePhoneDrawer } from "@/features/appearance";
import { usePreview, toPhoneMockupProps } from "@/features/dashboard";
import { PhoneMockup } from "@/shared/ui/phone/PhoneMockup";
import { Smartphone, ExternalLink } from "lucide-react";
import { ProfileData } from "@/features/appearance/types/appearance.types";
import { toIntlLocale, useTranslation } from "@/shared/i18n";

export default function AppearancePage() {
  const { t, locale } = useTranslation();
  const { preview, updateProfile } = usePreview();
  const [isSaving, setIsSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [lastAutoSaved, setLastAutoSaved] = useState<string | null>(null);
  const [showMobilePreview, setShowMobilePreview] = useState(false);

  const isFirstRender = useRef(true);
  const hasUserEditedRef = useRef(false);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const latestPayloadRef = useRef<Record<string, unknown> | null>(null);

  const getAppearancePatchPayload = useCallback(() => ({
    themeKey: preview.themeKey, accentColor: preview.accentColor, buttonStyle: preview.buttonStyle,
    borderRadius: preview.borderRadius, font: preview.font, backgroundType: preview.backgroundType,
    customBackground: preview.customBackground, buttonShadow: preview.buttonShadow,
    socialPosition: preview.socialPosition, cardStyle: preview.cardStyle,
    bgOverlayOpacity: preview.bgOverlayOpacity,
    avatarFrameShape: preview.avatarFrameShape,
    avatarBorderWidth: preview.avatarBorderWidth,
    avatarBorderColor: preview.avatarBorderColor,
    badgeEnabled: preview.badgeEnabled,
    badgeShape: preview.badgeShape,
    badgeSize: preview.badgeSize,
    badgeColor: preview.badgeColor,
    badgeIcon: preview.badgeIcon,
    layoutMode: preview.layoutMode,
  }), [
    preview.themeKey, preview.accentColor, preview.buttonStyle, preview.borderRadius, preview.font,
    preview.backgroundType, preview.customBackground, preview.buttonShadow, preview.socialPosition,
    preview.cardStyle, preview.bgOverlayOpacity, preview.avatarFrameShape, preview.avatarBorderWidth,
    preview.avatarBorderColor, preview.badgeEnabled, preview.badgeShape, preview.badgeSize,
    preview.badgeColor, preview.badgeIcon, preview.layoutMode,
  ]);

  const getCustomizerProfile = (): ProfileData => ({
    displayName: preview.displayName,
    bio: preview.bio,
    avatarUrl: preview.avatarUrl,
    ...getAppearancePatchPayload(),
  });

  const saveProfile = useCallback(async (isManual = false) => {
    if (abortControllerRef.current) abortControllerRef.current.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsSaving(true);
    setSaveError(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(getAppearancePatchPayload()),
        signal: controller.signal,
      });
      if (res.ok) {
        const timeStr = new Date().toLocaleTimeString(toIntlLocale(locale), { hour: "2-digit", minute: "2-digit" });
        setLastAutoSaved(
          isManual
            ? t("appearance.savedAt", { time: timeStr })
            : t("appearance.autoSavedAt", { time: timeStr })
        );
        if (isManual) {
          setSavedSuccess(true);
          setTimeout(() => setSavedSuccess(false), 2500);
        }
      } else {
        setSaveError(t("appearance.saveError"));
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name !== "AbortError") {
        setSaveError(t("appearance.saveNetworkError"));
      }
    } finally {
      if (abortControllerRef.current === controller) setIsSaving(false);
    }
  }, [getAppearancePatchPayload, locale, t]);

  latestPayloadRef.current = getAppearancePatchPayload();

  useEffect(() => {
    if (!preview.isLoaded) return;
    if (isFirstRender.current) { isFirstRender.current = false; return; }
    if (!hasUserEditedRef.current) return;
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => {
      hasUserEditedRef.current = false;
      void saveProfile(false);
    }, 600);
    return () => { if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current); };
  }, [
    preview.isLoaded, preview.themeKey, preview.accentColor, preview.buttonStyle,
    preview.borderRadius, preview.font, preview.backgroundType, preview.customBackground,
    preview.buttonShadow, preview.socialPosition, preview.cardStyle, preview.bgOverlayOpacity,
    preview.avatarFrameShape, preview.avatarBorderWidth, preview.avatarBorderColor,
    preview.badgeEnabled, preview.badgeShape, preview.badgeSize, preview.badgeColor, preview.badgeIcon,
    preview.layoutMode, saveProfile,
  ]);

  useEffect(() => {
    return () => {
      if (hasUserEditedRef.current && latestPayloadRef.current) {
        hasUserEditedRef.current = false;
        void fetch("/api/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(latestPayloadRef.current),
          keepalive: true,
        }).catch(() => {});
      }
    };
  }, []);

  const handleManualSave = () => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    hasUserEditedRef.current = false;
    saveProfile(true);
  };

  const handleProfileChange = (p: ProfileData) => {
    hasUserEditedRef.current = true;
    updateProfile({
      displayName: p.displayName, bio: p.bio || "", avatarUrl: p.avatarUrl || undefined,
      themeKey: p.themeKey || "layanDark", accentColor: p.accentColor || "#4edea3",
      buttonStyle: p.buttonStyle || "filled", borderRadius: p.borderRadius || "rounded-xl",
      font: p.font || "Cairo", backgroundType: p.backgroundType || "THEME",
      customBackground: p.customBackground !== undefined ? p.customBackground : null,
      buttonShadow: p.buttonShadow || "none", socialPosition: p.socialPosition || "top",
      cardStyle: p.cardStyle || "glass", bgOverlayOpacity: p.bgOverlayOpacity ?? 40,
      avatarFrameShape: p.avatarFrameShape || "circle",
      avatarBorderWidth: p.avatarBorderWidth || "2",
      avatarBorderColor: p.avatarBorderColor !== undefined ? p.avatarBorderColor : null,
      badgeEnabled: p.badgeEnabled ?? true,
      badgeShape: p.badgeShape || "circle",
      badgeSize: p.badgeSize || "md",
      badgeColor: p.badgeColor !== undefined ? p.badgeColor : null,
      badgeIcon: p.badgeIcon || "CheckCircle2",
      layoutMode: p.layoutMode || undefined,
    });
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
          <ThemeCustomizer profile={getCustomizerProfile()} onProfileChange={handleProfileChange} />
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
