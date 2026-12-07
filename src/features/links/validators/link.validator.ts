import { sanitizeUrl } from "@/shared/utils";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import { getLinkValidatorCopy, resolveLocaleArg } from "@/shared/i18n/utils/api-messages";
import { LinkValidationInput, LinkValidationResult } from "../types/links.types";
import { extractYouTubeEmbedUrl, extractSpotifyEmbedUrl } from "../utils/media-embed";

export function validateLinkInput(input: LinkValidationInput, locale?: Locale): LinkValidationResult {
  const copy = getLinkValidatorCopy(resolveLocaleArg(locale));
  if (!input.title || input.title.trim().length === 0) {
    return { valid: false, error: input.type === "HEADER" ? copy.headerRequired : copy.titleRequired };
  }

  const cleanTitle = input.title.trim();
  if (cleanTitle.length > 100) {
    return { valid: false, error: copy.titleMax };
  }

  if (input.type === "HEADER") {
    return {
      valid: true,
      title: cleanTitle,
      normalizedUrl: "https://header.anlinks.dev",
    };
  }

  const urlCheck = sanitizeUrl(input.url);
  if (!urlCheck.valid || !urlCheck.normalizedUrl) {
    return { valid: false, error: copy.invalidUrl };
  }

  if (input.type === "YOUTUBE" && !extractYouTubeEmbedUrl(urlCheck.normalizedUrl)) {
    return { valid: false, error: copy.invalidYoutube };
  }
  if (input.type === "SPOTIFY" && !extractSpotifyEmbedUrl(urlCheck.normalizedUrl)) {
    return { valid: false, error: copy.invalidSpotify };
  }

  return {
    valid: true,
    title: cleanTitle,
    normalizedUrl: urlCheck.normalizedUrl,
  };
}

export function reorderLinkItems<T extends { id: string; position: number }>(
  items: T[],
  fromIndex: number,
  toIndex: number
): T[] {
  if (
    fromIndex < 0 ||
    fromIndex >= items.length ||
    toIndex < 0 ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return items;
  }

  const result = [...items];
  const [removed] = result.splice(fromIndex, 1);
  result.splice(toIndex, 0, removed);

  return result.map((item, idx) => ({
    ...item,
    position: idx,
  }));
}

export function moveLinkById<T extends { id: string; position: number }>(
  allLinks: T[],
  sourceId: string,
  targetId: string
): T[] {
  if (!sourceId || !targetId || sourceId === targetId) return allLinks;
  const fromIndex = allLinks.findIndex((l) => l.id === sourceId);
  const toIndex = allLinks.findIndex((l) => l.id === targetId);
  if (fromIndex === -1 || toIndex === -1) return allLinks;

  const result = [...allLinks];
  const [moved] = result.splice(fromIndex, 1);
  result.splice(toIndex, 0, moved);

  return result.map((item, idx) => ({
    ...item,
    position: idx,
  }));
}

export function reorderLinkById<T extends { id: string; position: number }>(
  allLinks: T[],
  targetId: string,
  direction: "up" | "down",
  visibleIds: string[]
): T[] {
  const visibleIdx = visibleIds.indexOf(targetId);
  if (visibleIdx === -1) return allLinks;
  const swapVisibleIdx = direction === "up" ? visibleIdx - 1 : visibleIdx + 1;
  if (swapVisibleIdx < 0 || swapVisibleIdx >= visibleIds.length) return allLinks;

  const swapId = visibleIds[swapVisibleIdx];
  const fromIndex = allLinks.findIndex((l) => l.id === targetId);
  const toIndex = allLinks.findIndex((l) => l.id === swapId);
  if (fromIndex === -1 || toIndex === -1 || fromIndex === toIndex) return allLinks;

  const result = [...allLinks];
  const temp = result[fromIndex];
  result[fromIndex] = result[toIndex];
  result[toIndex] = temp;

  return result.map((item, idx) => ({
    ...item,
    position: idx,
  }));
}

export function filterLinks<T extends { isActive: boolean }>(
  links: T[],
  filter: "all" | "active" | "draft"
): T[] {
  if (filter === "active") return links.filter((l) => l.isActive);
  if (filter === "draft") return links.filter((l) => !l.isActive);
  return links;
}

