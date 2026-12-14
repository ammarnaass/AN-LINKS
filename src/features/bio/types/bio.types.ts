import type { BioAgentMessage, BioAgentActionCard } from "@/features/ai";
import type {
  ProfileData,
  ButtonStyle,
  ButtonShadow,
  BorderRadius,
  FontFamily,
  BackgroundType,
  SocialPosition,
  CardStyle,
  AvatarFrameShape,
  AvatarBorderWidth,
  BadgeShape,
  BadgeSize,
} from "@/shared/types/theme-profile.types";

export type {
  ProfileData,
  ButtonStyle,
  ButtonShadow,
  BorderRadius,
  FontFamily,
  BackgroundType,
  SocialPosition,
  CardStyle,
  AvatarFrameShape,
  AvatarBorderWidth,
  BadgeShape,
  BadgeSize,
};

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

export interface CreatorMediaKitData {
  username: string;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  location: string | null;
  accentColor: string;
  isVerified: boolean;
  socials: { id: string; network: string; url: string }[];
  stats: {
    totalClicks: number;
    activeLinksCount: number;
    activeProductsCount: number;
    averageRating: number | null;
    reviewsCount: number;
  };
  topCountries: { country: string; clicks: number }[];
  topDevices: { device: string; clicks: number }[];
}

export interface StoreReceiptBannerItem {
  productId: string;
  message: string;
  deliveryUrl?: string | null;
  bumpItems?: { orderId: string; productTitle: string; deliveryUrl?: string | null }[];
  bundleDeliverables?: { productId: string; productTitle: string; productType: string; accessUrl: string | null }[];
}

export interface BioAgentChatEntry extends BioAgentMessage {
  actions?: BioAgentActionCard[];
}

