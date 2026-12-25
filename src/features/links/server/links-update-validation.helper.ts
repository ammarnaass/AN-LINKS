import type { UpdateLinkInput } from "../types/links.types";
import { sanitizeUrl, sanitizeThumbnailUrl } from "@/shared/utils/url-sanitizer";
import { extractSpotifyEmbedUrl, extractYouTubeEmbedUrl } from "../utils/media-embed";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import { getStudioApiCopy } from "@/shared/i18n/utils/studio-api-i18n";
import {
  ALLOWED_LINK_TYPES,
  MAX_LINK_PIN_LENGTH,
  MAX_LINK_TITLE_LENGTH,
  parseOptionalDate,
  parseSafeStyleField,
  validateLinkScheduleRange,
} from "./link-validation.helper";

export function validateLinkUpdateFields(
  body: UpdateLinkInput,
  existing: { type: string; scheduledStart: Date | null; scheduledEnd: Date | null },
  locale: Locale
) {
  const t = getStudioApiCopy(locale);
  if (typeof body.type === "string" && !ALLOWED_LINK_TYPES.has(body.type)) {
    return { ok: false as const, error: t.linkTypeUnsupported };
  }

  let cleanTitle: string | undefined;
  if (typeof body.title === "string") {
    cleanTitle = body.title.trim();
    if (!cleanTitle) return { ok: false as const, error: t.linkTitleReq };
    if (cleanTitle.length > MAX_LINK_TITLE_LENGTH) {
      return { ok: false as const, error: t.linkTitleMax(MAX_LINK_TITLE_LENGTH) };
    }
  }

  const targetType = typeof body.type === "string" ? body.type : existing.type;
  let cleanUrl: string | undefined;
  if (typeof body.url === "string") {
    if (targetType === "HEADER") {
      cleanUrl = body.url.trim();
    } else {
      const checked = sanitizeUrl(body.url);
      if (!checked.valid || !checked.normalizedUrl) {
        return { ok: false as const, error: checked.error || t.linkInvalidUrl };
      }
      cleanUrl = checked.normalizedUrl;
      if (targetType === "YOUTUBE" && !extractYouTubeEmbedUrl(cleanUrl)) {
        return { ok: false as const, error: t.linkBadYoutube };
      }
      if (targetType === "SPOTIFY" && !extractSpotifyEmbedUrl(cleanUrl)) {
        return { ok: false as const, error: t.linkBadSpotify };
      }
    }
  }

  let cleanThumb: string | null | undefined;
  if (typeof body.thumbnailUrl !== "undefined") {
    if (!body.thumbnailUrl) cleanThumb = null;
    else {
      const checked = sanitizeThumbnailUrl(body.thumbnailUrl);
      if (!checked.valid || !checked.normalizedUrl) {
        return { ok: false as const, error: checked.error || t.linkBadThumb };
      }
      cleanThumb = checked.normalizedUrl;
    }
  }

  let cleanAbVariantUrl: string | null | undefined;
  if (typeof body.abVariantUrl !== "undefined") {
    if (!body.abVariantUrl || !body.abVariantUrl.trim()) cleanAbVariantUrl = null;
    else {
      const checkedVariant = sanitizeUrl(body.abVariantUrl);
      if (!checkedVariant.valid || !checkedVariant.normalizedUrl) {
        return { ok: false as const, error: checkedVariant.error || t.linkBadVariant };
      }
      cleanAbVariantUrl = checkedVariant.normalizedUrl;
    }
  }

  let parsedStartVal: Date | null | undefined;
  if (typeof body.scheduledStart !== "undefined") {
    const parsedStart = parseOptionalDate(body.scheduledStart, "scheduledStart", locale);
    if (!parsedStart.valid) return { ok: false as const, error: parsedStart.error };
    parsedStartVal = parsedStart.value;
  }
  let parsedEndVal: Date | null | undefined;
  if (typeof body.scheduledEnd !== "undefined") {
    const parsedEnd = parseOptionalDate(body.scheduledEnd, "scheduledEnd", locale);
    if (!parsedEnd.valid) return { ok: false as const, error: parsedEnd.error };
    parsedEndVal = parsedEnd.value;
  }

  const rangeError = validateLinkScheduleRange(
    parsedStartVal !== undefined ? parsedStartVal : existing.scheduledStart,
    parsedEndVal !== undefined ? parsedEndVal : existing.scheduledEnd,
    locale
  );
  if (rangeError) return { ok: false as const, error: rangeError };

  let cleanPin: string | null | undefined;
  if (typeof body.pinCode !== "undefined") {
    cleanPin = typeof body.pinCode === "string" && body.pinCode.trim() ? body.pinCode.trim() : null;
    if (cleanPin && cleanPin.length > MAX_LINK_PIN_LENGTH) {
      return { ok: false as const, error: t.linkPinMax(MAX_LINK_PIN_LENGTH) };
    }
  }

  const bgCheck = parseSafeStyleField(body.customBgColor, "customBgColor", locale);
  const txtCheck = parseSafeStyleField(body.customTextColor, "customTextColor", locale);
  const brdCheck = parseSafeStyleField(body.customBorderColor, "customBorderColor", locale);
  const shdCheck = parseSafeStyleField(body.customShadow, "customShadow", locale);
  for (const check of [bgCheck, txtCheck, brdCheck, shdCheck]) {
    if (!check.valid) return { ok: false as const, error: check.error };
  }

  return {
    ok: true as const,
    cleanTitle,
    cleanUrl,
    cleanThumb,
    cleanAbVariantUrl,
    parsedStartVal,
    parsedEndVal,
    cleanPin,
    bgCheck,
    txtCheck,
    brdCheck,
    shdCheck,
  };
}
