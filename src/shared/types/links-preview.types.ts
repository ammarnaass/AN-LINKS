export interface PlatformDTO {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  category: string;
  defaultIcon: string;
  brandColor: string;
  domainPattern: string;
  urlPlaceholder: string;
  isEnabled: boolean;
  isVerified: boolean;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
  _count?: {
    links?: number;
    clicks?: number;
  };
}

export type LinkType = "LINK" | "HEADER" | "YOUTUBE" | "SPOTIFY";

export interface LinkData {
  id: string;
  userId?: string;
  title: string;
  url: string;
  type?: LinkType | string;
  icon?: string | null;
  position: number;
  isActive: boolean;
  isPinned?: boolean;
  isArchived?: boolean;
  platformId?: string | null;
  platform?: PlatformDTO | null;
  category?: string;
  clicks?: number;
  clicksCount?: number;
  createdAt?: string;
  thumbnailUrl?: string | null;
  customBgColor?: string | null;
  customTextColor?: string | null;
  customBorderColor?: string | null;
  customShadow?: string | null;
  bentoSpan?: string | null;
  scheduledStart?: string | null;
  scheduledEnd?: string | null;
  pinCode?: string | null;
  isSensitive?: boolean;
  abTestEnabled?: boolean;
  abVariantTitle?: string | null;
  abVariantUrl?: string | null;
  abClicksA?: number;
  abClicksB?: number;
}

export interface SocialItem {
  id: string;
  network: string;
  url: string;
  position?: number;
  platformId?: string | null;
  platform?: PlatformDTO | null;
}
