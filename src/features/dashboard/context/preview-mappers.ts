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

export const DEFAULT_PREVIEW: PreviewState = {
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
