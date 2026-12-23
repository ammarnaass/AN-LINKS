"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { toIntlLocale, useTranslation } from "@/shared/i18n";
import { usePreview } from "@/shared/preview";
import type { ProfileData } from "../types/appearance.types";
import { patchAppearanceProfile } from "../services/appearance.client";

/** Manages debounced + keepalive autosave and live profile updates for AppearancePage. */
export function useAppearanceAutosave() {
  const { t, locale } = useTranslation();
  const { preview, updateProfile } = usePreview();
  const [isSaving, setIsSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [lastAutoSaved, setLastAutoSaved] = useState<string | null>(null);

  const isFirstRender = useRef(true);
  const hasUserEditedRef = useRef(false);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const latestPayloadRef = useRef<Record<string, unknown> | null>(null);
  const lastSyncedRef = useRef<Record<string, unknown> | null>(null);

  const getAppearancePatchPayload = useCallback(() => ({
    displayName: preview.displayName, bio: preview.bio,
    location: preview.location ?? null, avatarUrl: preview.avatarUrl ?? null,
    themeKey: preview.themeKey, accentColor: preview.accentColor, buttonStyle: preview.buttonStyle,
    borderRadius: preview.borderRadius, font: preview.font, backgroundType: preview.backgroundType,
    customBackground: preview.customBackground, buttonShadow: preview.buttonShadow,
    socialPosition: preview.socialPosition, cardStyle: preview.cardStyle,
    bgOverlayOpacity: preview.bgOverlayOpacity, avatarFrameShape: preview.avatarFrameShape,
    avatarBorderWidth: preview.avatarBorderWidth, avatarBorderColor: preview.avatarBorderColor,
    badgeEnabled: preview.badgeEnabled, badgeShape: preview.badgeShape, badgeSize: preview.badgeSize,
    badgeColor: preview.badgeColor, badgeIcon: preview.badgeIcon, layoutMode: preview.layoutMode,
    appearanceConfig: preview.appearanceConfig ?? null,
  }), [
    preview.displayName, preview.bio, preview.location, preview.avatarUrl,
    preview.themeKey, preview.accentColor, preview.buttonStyle, preview.borderRadius, preview.font,
    preview.backgroundType, preview.customBackground, preview.buttonShadow, preview.socialPosition,
    preview.cardStyle, preview.bgOverlayOpacity, preview.avatarFrameShape, preview.avatarBorderWidth,
    preview.avatarBorderColor, preview.badgeEnabled, preview.badgeShape, preview.badgeSize,
    preview.badgeColor, preview.badgeIcon, preview.layoutMode, preview.appearanceConfig,
  ]);

  const computeDiffPayload = useCallback((full: Record<string, unknown>) => {
    const base = lastSyncedRef.current;
    if (!base) return full;
    const diff: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(full)) {
      if (JSON.stringify(base[k]) !== JSON.stringify(v)) diff[k] = v;
    }
    return Object.keys(diff).length > 0 ? diff : full;
  }, []);

  const customizerProfile: ProfileData = getAppearancePatchPayload();

  const saveProfile = useCallback(async (isManual = false) => {
    if (abortControllerRef.current) abortControllerRef.current.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsSaving(true);
    setSaveError(null);
    const full = getAppearancePatchPayload();
    const payload = computeDiffPayload(full);
    try {
      const { ok, data } = await patchAppearanceProfile(payload, { signal: controller.signal });
      if (ok) {
        lastSyncedRef.current = full;
        const timeStr = new Date().toLocaleTimeString(toIntlLocale(locale), { hour: "2-digit", minute: "2-digit" });
        setLastAutoSaved(isManual ? t("appearance.savedAt", { time: timeStr }) : t("appearance.autoSavedAt", { time: timeStr }));
        if (isManual) {
          setSavedSuccess(true);
          setTimeout(() => setSavedSuccess(false), 2500);
        }
      } else {
        setSaveError(data?.error || t("appearance.saveError"));
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name !== "AbortError") setSaveError(t("appearance.saveNetworkError"));
    } finally {
      if (abortControllerRef.current === controller) setIsSaving(false);
    }
  }, [computeDiffPayload, getAppearancePatchPayload, locale, t]);

  latestPayloadRef.current = computeDiffPayload(getAppearancePatchPayload());

  useEffect(() => {
    if (!preview.isLoaded) return;
    if (isFirstRender.current) {
      isFirstRender.current = false;
      lastSyncedRef.current = getAppearancePatchPayload();
      return;
    }
    if (!hasUserEditedRef.current) return;
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => {
      hasUserEditedRef.current = false;
      void saveProfile(false);
    }, 600);
    return () => { if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current); };
  }, [
    preview.isLoaded, preview.displayName, preview.bio, preview.location, preview.avatarUrl,
    preview.themeKey, preview.accentColor, preview.buttonStyle, preview.borderRadius,
    preview.font, preview.backgroundType, preview.customBackground, preview.buttonShadow, preview.socialPosition,
    preview.cardStyle, preview.bgOverlayOpacity, preview.avatarFrameShape, preview.avatarBorderWidth,
    preview.avatarBorderColor, preview.badgeEnabled, preview.badgeShape, preview.badgeSize,
    preview.badgeColor, preview.badgeIcon, preview.layoutMode, preview.appearanceConfig,
    getAppearancePatchPayload, saveProfile,
  ]);

  useEffect(() => {
    return () => {
      if (hasUserEditedRef.current && latestPayloadRef.current) {
        hasUserEditedRef.current = false;
        void patchAppearanceProfile(latestPayloadRef.current, { keepalive: true }).catch(() => {});
      }
    };
  }, []);

  const handleManualSave = () => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    hasUserEditedRef.current = false;
    void saveProfile(true);
  };

  const handleProfileChange = (p: ProfileData) => {
    hasUserEditedRef.current = true;
    updateProfile({
      displayName: p.displayName, bio: p.bio ?? "",
      location: p.location !== undefined ? p.location : null,
      avatarUrl: p.avatarUrl !== undefined ? p.avatarUrl : null,
      themeKey: p.themeKey || "layanDark", accentColor: p.accentColor || "#4edea3",
      buttonStyle: p.buttonStyle || "filled", borderRadius: p.borderRadius || "rounded-xl",
      font: p.font || "Cairo", backgroundType: p.backgroundType || "THEME",
      customBackground: p.customBackground !== undefined ? p.customBackground : null,
      buttonShadow: p.buttonShadow || "none", socialPosition: p.socialPosition || "top",
      cardStyle: p.cardStyle || "glass", bgOverlayOpacity: p.bgOverlayOpacity ?? 40,
      avatarFrameShape: p.avatarFrameShape || "circle", avatarBorderWidth: p.avatarBorderWidth || "2",
      avatarBorderColor: p.avatarBorderColor !== undefined ? p.avatarBorderColor : null,
      badgeEnabled: p.badgeEnabled ?? true, badgeShape: p.badgeShape || "circle",
      badgeSize: p.badgeSize || "md", badgeColor: p.badgeColor !== undefined ? p.badgeColor : null,
      badgeIcon: p.badgeIcon || "CheckCircle2", layoutMode: p.layoutMode || undefined,
      appearanceConfig: p.appearanceConfig !== undefined ? p.appearanceConfig : null,
    });
  };

  return { preview, customizerProfile, isSaving, savedSuccess, saveError, lastAutoSaved, handleManualSave, handleProfileChange };
}
