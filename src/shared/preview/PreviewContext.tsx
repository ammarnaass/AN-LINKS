"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { usePathname } from "next/navigation";
import {
  DEFAULT_PREVIEW,
  PreviewContextValue,
  PreviewLinkItem,
  PreviewSocialItem,
  PreviewState,
} from "./preview-mappers";
import { fetchPreviewBundle } from "@/shared/lib/preview.client";

export * from "./preview-mappers";

const PreviewContext = createContext<PreviewContextValue | undefined>(undefined);

export function PreviewProvider({
  children,
  initialData,
}: {
  children: React.ReactNode;
  initialData?: Partial<PreviewState>;
}) {
  const pathname = usePathname() || "";
  const hasCompleteInitialData = Boolean(initialData && Array.isArray(initialData.links) && initialData.username);
  const [preview, setPreview] = useState<PreviewState>({
    ...DEFAULT_PREVIEW,
    ...initialData,
    isLoaded: hasCompleteInitialData,
  });

  useEffect(() => {
    if (hasCompleteInitialData) return;
    const isPreviewRoute = pathname === "/dashboard" || pathname === "/dashboard/appearance";
    if (!isPreviewRoute) return;

    let active = true;
    fetchPreviewBundle()
      .then(({ profileData: p, linksData: l }) => {
        if (!active) return;
        if (p?.profile) {
          const prof = p.profile;
          setPreview((prev) => ({
            ...prev,
            username: prof.username || prev.username,
            displayName: prof.displayName || prev.displayName,
            bio: prof.bio !== undefined ? (prof.bio ?? "") : prev.bio,
            location: prof.location !== undefined ? prof.location : prev.location,
            avatarUrl: prof.avatarUrl !== undefined ? prof.avatarUrl : prev.avatarUrl,
            themeKey: prof.themeKey || prev.themeKey,
            accentColor: prof.accentColor || prev.accentColor,
            buttonStyle: prof.buttonStyle || prev.buttonStyle,
            buttonShadow: prof.buttonShadow || prev.buttonShadow,
            borderRadius: prof.borderRadius || prev.borderRadius,
            font: prof.font || prev.font,
            backgroundType: prof.backgroundType || prev.backgroundType,
            customBackground: prof.customBackground !== undefined ? prof.customBackground : prev.customBackground,
            socialPosition: prof.socialPosition || prev.socialPosition,
            cardStyle: prof.cardStyle || prev.cardStyle,
            bgOverlayOpacity: prof.bgOverlayOpacity ?? prev.bgOverlayOpacity,
            avatarFrameShape: prof.avatarFrameShape || prev.avatarFrameShape,
            avatarBorderWidth: prof.avatarBorderWidth || prev.avatarBorderWidth,
            avatarBorderColor: prof.avatarBorderColor !== undefined ? prof.avatarBorderColor : prev.avatarBorderColor,
            badgeEnabled: prof.badgeEnabled ?? prev.badgeEnabled,
            badgeShape: prof.badgeShape || prev.badgeShape,
            badgeSize: prof.badgeSize || prev.badgeSize,
            badgeColor: prof.badgeColor !== undefined ? prof.badgeColor : prev.badgeColor,
            badgeIcon: prof.badgeIcon || prev.badgeIcon,
            layoutMode: prof.layoutMode || prev.layoutMode,
            appearanceConfig: prof.appearanceConfig !== undefined ? prof.appearanceConfig : prev.appearanceConfig,
            isPublished: prof.isPublished !== false,
            productsCount: prof.previewMeta?.productsCount ?? prev.productsCount,
            previewProducts: prof.previewMeta?.previewProducts ?? prev.previewProducts,
            servicesCount: prof.previewMeta?.servicesCount ?? prev.servicesCount,
            newsletterEnabled: prof.previewMeta?.newsletterEnabled ?? prev.newsletterEnabled,
            newsletterTitle:
              prof.previewMeta?.newsletterTitle !== undefined
                ? prof.previewMeta.newsletterTitle
                : prev.newsletterTitle,
            allowRemoveBranding: prof.previewMeta?.allowRemoveBranding ?? prev.allowRemoveBranding,
            allowAiCopilot: prof.previewMeta?.allowAiCopilot ?? prev.allowAiCopilot,
            links: l?.links || [],
            socials: l?.socials || [],
            fetchError: null,
            isLoaded: true,
          }));
        } else {
          setPreview((prev) => ({ ...prev, fetchError: "تعذر تحميل بيانات الملف الشخصي والروابط", isLoaded: true }));
        }
      })
      .catch(() => {
        if (active) setPreview((prev) => ({ ...prev, fetchError: "تعذر الاتصال بالخادم", isLoaded: true }));
      });
    return () => { active = false; };
  }, [hasCompleteInitialData, pathname]);

  const updateProfile = useCallback((partial: Partial<PreviewState>) => {
    setPreview((prev) => ({ ...prev, ...partial }));
  }, []);

  const updateLinks = useCallback(
    (linksOrUpdater: PreviewLinkItem[] | ((prev: PreviewLinkItem[]) => PreviewLinkItem[])) => {
      setPreview((prev) => ({
        ...prev,
        links: typeof linksOrUpdater === "function" ? linksOrUpdater(prev.links) : linksOrUpdater,
      }));
    },
    []
  );

  const updateSocials = useCallback(
    (socialsOrUpdater: PreviewSocialItem[] | ((prev: PreviewSocialItem[]) => PreviewSocialItem[])) => {
      setPreview((prev) => ({
        ...prev,
        socials: typeof socialsOrUpdater === "function" ? socialsOrUpdater(prev.socials) : socialsOrUpdater,
      }));
    },
    []
  );

  return (
    <PreviewContext.Provider value={{ preview, updateProfile, updateLinks, updateSocials }}>
      {children}
    </PreviewContext.Provider>
  );
}

export function usePreview() {
  const context = useContext(PreviewContext);
  if (!context) throw new Error("usePreview must be used within a PreviewProvider");
  return context;
}

export function useOptionalPreview() {
  return useContext(PreviewContext) ?? null;
}
