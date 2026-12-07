import { ProfileMetadataInput } from "../types/bio.types";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import { getPublicMetadataCopy } from "@/shared/i18n/utils/api-messages";

/** Builds OpenGraph and Twitter SEO metadata for a public bio profile. */
export function generateProfileMetadata(input: ProfileMetadataInput, locale: Locale = "ar") {
  const title = `${input.displayName} (@${input.username}) | AN LINKS`;
  const description = input.bio || getPublicMetadataCopy(locale).officialLinks(input.displayName);
  const ogUrl = `/api/og/${encodeURIComponent(input.username.toLowerCase().trim())}`;
  const images = input.avatarUrl ? [ogUrl, input.avatarUrl] : [ogUrl];

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images,
      type: "profile",
    },
    twitter: {
      card: "summary_large_image" as const,
      title,
      description,
      images,
    },
  };
}

/** Filters active links and sorts them ascending by position. */
export function filterActiveLinks<T extends { isActive: boolean; position: number }>(links: T[]): T[] {
  return links
    .filter((link) => link.isActive)
    .sort((a, b) => a.position - b.position);
}
