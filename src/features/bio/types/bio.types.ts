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
}

export interface SocialItem {
  id: string;
  network: string;
  url: string;
}

export interface LinkItem {
  id: string;
  title: string;
  url: string;
  type?: string;
  isActive: boolean;
  position: number;
  category?: string;
  icon?: string | null;
  thumbnailUrl?: string | null;
  customBgColor?: string | null;
  customTextColor?: string | null;
  customBorderColor?: string | null;
  customShadow?: string | null;
  bentoSpan?: "1x1" | "2x1" | "1x2" | "2x2" | string | null;
  hasPin?: boolean;
  isSensitive?: boolean;
}

export interface DigitalProductItem {
  id: string;
  title: string;
  description?: string | null;
  price: number;
  currency: string;
  productType: string;
  salesCount: number;
  isOrderBumpActive?: boolean;
  orderBumpProductId?: string | null;
  bumpPrice?: number | null;
  bumpHeadline?: string | null;
  bumpDescription?: string | null;
  bumpProductTitle?: string | null;
  isScarcityActive?: boolean;
  flashSalePrice?: number | null;
  flashSaleEndsAt?: string | Date | null;
  stockLimit?: number | null;
  pppEnabled?: boolean;
}

export interface StoreGatewayOption {
  code: string;
  nameAr: string;
  nameEn: string;
  isTestMode: boolean;
  supportedCurrencies: string[];
}

export interface ProfileMetadataInput {
  displayName: string;
  bio?: string | null;
  username: string;
  avatarUrl?: string | null;
}

export interface ReportValidationInput {
  username: string;
  reason: string;
  details?: string | null;
}

export interface ReportValidationResult {
  valid: boolean;
  username?: string;
  reason?: string;
  details?: string | null;
  error?: string;
}

