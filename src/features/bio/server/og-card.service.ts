import { prisma } from "@/shared/db";
import type { Locale } from "@/shared/i18n/types/i18n.types";

export interface PublicOgCardData {
  cleanUsername: string;
  locale: Locale;
  displayName: string;
  bio: string;
  accent: string;
  linksCount: number;
  isVerified: boolean;
  safeAvatar: string | null;
}

/** Loads sanitized public profile fields for dynamic OpenGraph card rendering. */
export async function getPublicOgCardData(cleanUsername: string, locale: Locale): Promise<PublicOgCardData> {
  const user = await prisma.user.findUnique({
    where: { username: cleanUsername },
    select: {
      username: true,
      isSuspended: true,
      isDeleted: true,
      profile: {
        select: {
          displayName: true,
          bio: true,
          avatarUrl: true,
          accentColor: true,
          badgeEnabled: true,
          isPublished: true,
        },
      },
      _count: {
        select: { links: { where: { isActive: true, isArchived: false } } },
      },
    },
  });

  const isPublic = Boolean(user && !user.isSuspended && !user.isDeleted && user.profile?.isPublished);
  const displayName = isPublic ? user!.profile!.displayName : `@${cleanUsername}`;
  const fallbackBio =
    locale === "en"
      ? "Official Creator Links & Storefront"
      : locale === "fr"
        ? "Page officielle de liens et boutique"
        : "صفحة الروابط والمتجر الرقمي الرسمية";
  const defaultBrandBio =
    locale === "en"
      ? "AN LINKS Creator Links & Digital Commerce"
      : locale === "fr"
        ? "AN LINKS — Liens et commerce numérique"
        : "منصة AN LINKS للروابط والتجارة الرقمية";
  const bio = isPublic ? user!.profile!.bio || fallbackBio : defaultBrandBio;
  const accent = (isPublic ? user?.profile?.accentColor : null) || "#4edea3";
  const linksCount = isPublic ? (user?._count?.links ?? 0) : 0;
  const isVerified = isPublic && Boolean(user?.profile?.badgeEnabled);
  const safeAvatar =
    isPublic && user?.profile?.avatarUrl && /^https?:\/\//i.test(user.profile.avatarUrl)
      ? user.profile.avatarUrl
      : null;

  return { cleanUsername, locale, displayName, bio, accent, linksCount, isVerified, safeAvatar };
}
