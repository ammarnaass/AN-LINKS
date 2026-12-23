import type { LinkData, SocialItem } from "@/shared/types/links-preview.types";
import type { AppearanceConfig, PartialAppearanceConfig } from "@/shared/types/appearance-config.types";
import { mapLinksToPhonePreview } from "@/shared/ui/phone/phone-mappers";

export { mapLinksToPhonePreview };

export type PreviewLinkItem = LinkData;
export type PreviewSocialItem = SocialItem;
export interface PreviewProductItem {
  id: string;
  title: string;
  price: number;
  currency: string;
}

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
  appearanceConfig?: AppearanceConfig | PartialAppearanceConfig | null;
  isPublished: boolean;
  isLoaded: boolean;
  fetchError?: string | null;
  links: LinkData[];
  socials: SocialItem[];
  productsCount?: number;
  previewProducts?: PreviewProductItem[];
  servicesCount?: number;
  newsletterEnabled?: boolean;
  newsletterTitle?: string | null;
  allowRemoveBranding?: boolean;
  allowAiCopilot?: boolean;
}

export interface PreviewContextValue {
  preview: PreviewState;
  updateProfile: (partial: Partial<PreviewState>) => void;
  updateLinks: (links: PreviewLinkItem[] | ((prev: PreviewLinkItem[]) => PreviewLinkItem[])) => void;
  updateSocials: (socials: PreviewSocialItem[] | ((prev: PreviewSocialItem[]) => PreviewSocialItem[])) => void;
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
    appearanceConfig: preview.appearanceConfig ?? null,
    links: mapLinksToPhonePreview(preview.links),
    socials: preview.socials,
    productsCount: preview.productsCount ?? 0,
    previewProducts: preview.previewProducts ?? [],
    servicesCount: preview.servicesCount ?? 0,
    newsletterEnabled: preview.newsletterEnabled ?? true,
    newsletterTitle: preview.newsletterTitle ?? null,
    allowRemoveBranding: Boolean(preview.allowRemoveBranding),
    allowAiCopilot: Boolean(preview.allowAiCopilot),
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
  appearanceConfig: null,
  isPublished: true,
  isLoaded: false,
  links: [],
  socials: [],
  productsCount: 0,
  previewProducts: [],
  servicesCount: 0,
  newsletterEnabled: true,
  newsletterTitle: null,
  allowRemoveBranding: false,
  allowAiCopilot: false,
};
