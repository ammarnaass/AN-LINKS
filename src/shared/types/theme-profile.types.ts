import type { AppearanceConfig, PartialAppearanceConfig } from "./appearance-config.types";

export type ButtonStyle = "filled" | "glass" | "soft" | "outline";
export type ButtonShadow = "none" | "soft" | "strong" | "glow";
export type BorderRadius = "rounded-none" | "rounded-md" | "rounded-xl" | "rounded-full";
export type FontFamily = "Cairo" | "Tajawal" | "IBMPlex" | "Almarai" | "ReadexPro";
export type BackgroundType = "THEME" | "SOLID" | "GRADIENT" | "IMAGE";
export type SocialPosition = "top" | "bottom";
export type CardStyle = "glass" | "solid" | "glow" | "outline";
export type AvatarFrameShape = "circle" | "squircle" | "hexagon" | "octagon" | "none";
export type AvatarBorderWidth = "0" | "2" | "4" | "6" | "8";
export type BadgeShape = "circle" | "shield" | "star" | "scallop" | "hexagon";
export type BadgeSize = "sm" | "md" | "lg" | "xl";

export interface ThemeProfileVisualInput {
  themeKey?: string | null;
  accentColor?: string | null;
  buttonStyle?: string | null;
  borderRadius?: string | null;
  font?: string | null;
  backgroundType?: string | null;
  customBackground?: string | null;
  buttonShadow?: string | null;
  bgOverlayOpacity?: number | null;
  cardStyle?: string | null;
}

export interface ProfileData {
  displayName: string;
  bio?: string | null;
  avatarUrl?: string | null;
  location?: string | null;
  timezone?: string | null;
  themeKey?: string | null;
  accentColor?: string | null;
  buttonStyle?: string | null;
  borderRadius?: string | null;
  font?: string | null;
  backgroundType?: string | null;
  customBackground?: string | null;
  buttonShadow?: string | null;
  socialPosition?: string | null;
  cardStyle?: string | null;
  layoutMode?: "LIST" | "BENTO_2D" | string | null;
  bgOverlayOpacity?: number | null;
  isPublished?: boolean | null;
  metaPixelId?: string | null;
  tiktokPixelId?: string | null;
  googleAnalyticsId?: string | null;
  snapchatPixelId?: string | null;
  avatarFrameShape?: AvatarFrameShape | string | null;
  avatarBorderWidth?: AvatarBorderWidth | string | null;
  avatarBorderColor?: string | null;
  badgeEnabled?: boolean | null;
  badgeShape?: BadgeShape | string | null;
  badgeSize?: BadgeSize | string | null;
  badgeColor?: string | null;
  badgeIcon?: string | null;
  newsletterEnabled?: boolean | null;
  newsletterTitle?: string | null;
  newsletterSubtitle?: string | null;
  newsletterButtonText?: string | null;
  appearanceConfig?: AppearanceConfig | PartialAppearanceConfig | unknown;
}

export interface PreviewLinkItemInput {
  id: string;
  title: string;
  url: string;
  isActive?: boolean;
  isArchived?: boolean;
  isPinned?: boolean;
  position?: number;
  scheduledStart?: string | null;
  scheduledEnd?: string | null;
  hasPin?: boolean;
  isSensitive?: boolean;
  thumbnailUrl?: string | null;
  customBgColor?: string | null;
  customTextColor?: string | null;
  customBorderColor?: string | null;
  customShadow?: string | null;
  bentoSpan?: string | null;
  type?: string;
}
