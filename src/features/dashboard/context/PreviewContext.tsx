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
    Promise.all([
      fetch("/api/profile").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/links").then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([p, l]) => {
        if (!active) return;
        if (p?.profile) {
          setPreview((prev) => ({
            ...prev,
            username: p.profile.username || prev.username,
            displayName: p.profile.displayName || prev.displayName,
            bio: p.profile.bio !== undefined ? (p.profile.bio ?? "") : prev.bio,
            location: p.profile.location !== undefined ? p.profile.location : prev.location,
            avatarUrl: p.profile.avatarUrl !== undefined ? p.profile.avatarUrl : prev.avatarUrl,
            themeKey: p.profile.themeKey || prev.themeKey,
            accentColor: p.profile.accentColor || prev.accentColor,
            buttonStyle: p.profile.buttonStyle || prev.buttonStyle,
            buttonShadow: p.profile.buttonShadow || prev.buttonShadow,
            borderRadius: p.profile.borderRadius || prev.borderRadius,
            font: p.profile.font || prev.font,
            backgroundType: p.profile.backgroundType || prev.backgroundType,
            customBackground:
              p.profile.customBackground !== undefined
                ? p.profile.customBackground
                : prev.customBackground,
            socialPosition: p.profile.socialPosition || prev.socialPosition,
            cardStyle: p.profile.cardStyle || prev.cardStyle,
            bgOverlayOpacity: p.profile.bgOverlayOpacity ?? prev.bgOverlayOpacity,
            avatarFrameShape: p.profile.avatarFrameShape || prev.avatarFrameShape,
            avatarBorderWidth: p.profile.avatarBorderWidth || prev.avatarBorderWidth,
            avatarBorderColor:
              p.profile.avatarBorderColor !== undefined ? p.profile.avatarBorderColor : prev.avatarBorderColor,
            badgeEnabled: p.profile.badgeEnabled ?? prev.badgeEnabled,
            badgeShape: p.profile.badgeShape || prev.badgeShape,
            badgeSize: p.profile.badgeSize || prev.badgeSize,
            badgeColor: p.profile.badgeColor !== undefined ? p.profile.badgeColor : prev.badgeColor,
            badgeIcon: p.profile.badgeIcon || prev.badgeIcon,
            layoutMode: p.profile.layoutMode || prev.layoutMode,
            isPublished: p.profile.isPublished !== false,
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
    return () => {
      active = false;
    };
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
  if (!context) {
    throw new Error("usePreview must be used within a PreviewProvider");
  }
  return context;
}

export function useOptionalPreview() {
  return useContext(PreviewContext) ?? null;
}
