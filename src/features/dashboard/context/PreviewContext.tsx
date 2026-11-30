"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { usePathname } from "next/navigation";
import type { LinkData, SocialItem } from "@/features/links/types/links.types";

export type PreviewLinkItem = LinkData;
export type PreviewSocialItem = SocialItem;

export interface PreviewState {
  username: string;
  displayName: string;
  bio: string;
  location?: string | null;
  avatarUrl?: string | null;
  themeKey: string;
  accentColor: string;
  buttonStyle: string;
  buttonShadow: string;
  borderRadius: string;
  font: string;
  backgroundType: string;
  customBackground: string | null;
  socialPosition: string;
  cardStyle: string;
  bgOverlayOpacity: number;
  avatarFrameShape: string;
  avatarBorderWidth: string;
  avatarBorderColor: string | null;
  badgeEnabled: boolean;
  badgeShape: string;
  badgeSize: string;
  badgeColor: string | null;
  badgeIcon: string;
  layoutMode?: string;
  isPublished: boolean;
  isLoaded: boolean;
  fetchError?: string | null;
  links: LinkData[];
  socials: SocialItem[];
}

export interface PreviewContextValue {
  preview: PreviewState;
  updateProfile: (partial: Partial<PreviewState>) => void;
  updateLinks: (links: PreviewLinkItem[] | ((prev: PreviewLinkItem[]) => PreviewLinkItem[])) => void;
  updateSocials: (socials: PreviewSocialItem[] | ((prev: PreviewSocialItem[]) => PreviewSocialItem[])) => void;
}

export function mapLinksToPhonePreview(links: LinkData[]) {
  return links.map((l) => ({
    id: l.id,
    title: l.title,
    url: l.pinCode ? "" : l.url,
    isActive: l.isActive,
    isArchived: Boolean(l.isArchived),
    isPinned: Boolean(l.isPinned),
    position: l.position,
    scheduledStart: l.scheduledStart,
    scheduledEnd: l.scheduledEnd,
    hasPin: Boolean(l.pinCode),
    isSensitive: Boolean(l.isSensitive),
    thumbnailUrl: l.thumbnailUrl,
    customBgColor: l.customBgColor,
    customTextColor: l.customTextColor,
    customBorderColor: l.customBorderColor,
    customShadow: l.customShadow,
    bentoSpan: l.bentoSpan,
    type: l.type,
  }));
}

export function toPhoneMockupProps(preview: PreviewState) {
  return {
    username: preview.username,
    displayName: preview.displayName,
    bio: preview.bio,
    location: preview.location,
    avatarUrl: preview.avatarUrl,
    themeKey: preview.themeKey,
    accentColor: preview.accentColor,
    buttonStyle: preview.buttonStyle as "filled" | "outline" | "glass" | "pill" | "gradient",
    buttonShadow: preview.buttonShadow,
    borderRadius: preview.borderRadius as "rounded-none" | "rounded-md" | "rounded-xl" | "rounded-full",
    font: preview.font || "Cairo",
    cardStyle: preview.cardStyle,
    bgOverlayOpacity: preview.bgOverlayOpacity,
    backgroundType: preview.backgroundType,
    customBackground: preview.customBackground,
    socialPosition: preview.socialPosition,
    avatarFrameShape: preview.avatarFrameShape,
    avatarBorderWidth: preview.avatarBorderWidth,
    avatarBorderColor: preview.avatarBorderColor,
    badgeEnabled: preview.badgeEnabled,
    badgeShape: preview.badgeShape,
    badgeSize: preview.badgeSize,
    badgeColor: preview.badgeColor,
    badgeIcon: preview.badgeIcon,
    layoutMode: preview.layoutMode,
    links: mapLinksToPhonePreview(preview.links),
    socials: preview.socials,
  };
}

const DEFAULT_PREVIEW: PreviewState = {
  username: "creator",
  displayName: "صانع محتوى",
  bio: "أهلاً بكم في صفحتي الشخصية على منصة AN LINKS",
  location: null,
  avatarUrl: null,
  themeKey: "layanDark",
  accentColor: "#4edea3",
  buttonStyle: "filled",
  buttonShadow: "none",
  borderRadius: "rounded-xl",
  font: "Cairo",
  backgroundType: "THEME",
  customBackground: null,
  socialPosition: "top",
  cardStyle: "glass",
  bgOverlayOpacity: 40,
  avatarFrameShape: "circle",
  avatarBorderWidth: "2",
  avatarBorderColor: null,
  badgeEnabled: true,
  badgeShape: "circle",
  badgeSize: "md",
  badgeColor: null,
  badgeIcon: "CheckCircle2",
  layoutMode: "LIST",
  isPublished: true,
  isLoaded: false,
  links: [],
  socials: [],
};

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
