import { prisma } from "@/shared/db";
import { sanitizeUrl } from "@/shared/utils/url-sanitizer";
import { buildVCardPayload } from "../utils/vcard";
import {
  isLocalOrPrivateOrigin,
  normalizeOrigin,
  resolvePublicAppOrigin,
} from "../utils/nfc-origin.utils";

function toHttpsCandidate(domainOrUrl?: string | null): string | undefined {
  const clean = domainOrUrl?.trim();
  if (!clean) return undefined;
  return /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
}

export function getNfcAppOrigin(requestOrigin?: string, canonicalDomain?: string): string {
  const vercelProd = toHttpsCandidate(process.env.VERCEL_PROJECT_PRODUCTION_URL);
  const vercelPreview = toHttpsCandidate(process.env.VERCEL_URL);
  const dbDomain = toHttpsCandidate(canonicalDomain);
  const configuredPublic = [
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.NEXTAUTH_URL,
    vercelProd,
    dbDomain,
  ]
    .filter((value): value is string => Boolean(value && value.trim()))
    .map(normalizeOrigin)
    .find((origin) => !isLocalOrPrivateOrigin(origin));

  if (configuredPublic) {
    return configuredPublic;
  }
  if (requestOrigin && requestOrigin.trim()) {
    return normalizeOrigin(requestOrigin);
  }
  return resolvePublicAppOrigin([
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.NEXTAUTH_URL,
    vercelProd,
    vercelPreview,
    dbDomain,
  ]);
}

export function validateNfcRedirectUrl(rawUrl: string): string {
  if (typeof rawUrl !== "string") {
    throw new Error("صيغة رابط التوجيه غير صالحة");
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error("يرجى إدخال رابط التوجيه المباشر عند اختيار وضع الرابط المخصص");
  }
  if (trimmed.length > 500) {
    throw new Error("رابط التوجيه طويل جداً (الحد الأقصى 500 حرف)");
  }
  if (trimmed.startsWith("/") || trimmed.startsWith("\\")) {
    if (trimmed.startsWith("//") || trimmed.startsWith("/\\") || trimmed.startsWith("\\") || trimmed.includes("..")) {
      throw new Error("الرابط غير صالح لأسباب أمنية");
    }
    return trimmed;
  }

  const sanitized = sanitizeUrl(trimmed);
  if (!sanitized.valid || !sanitized.normalizedUrl) {
    throw new Error(sanitized.error || "صيغة رابط التوجيه غير صالحة (يجب أن يبدأ بـ https:// أو http://)");
  }
  return sanitized.normalizedUrl;
}

export type NfcScanResolution =
  | { status: "NOT_FOUND" }
  | { status: "DISABLED"; username: string; cardTitle: string }
  | { status: "REDIRECT"; url: string; username: string; targetMode: "BIO_PAGE" | "DIRECT_URL" }
  | { status: "VCARD"; vcf: string; filename: string; username: string };

export async function resolveNfcScan(
  cardCode: string,
  source: "nfc" | "qr",
  requestOrigin?: string,
  options?: { countScan?: boolean }
): Promise<NfcScanResolution> {
  const cleanCode = typeof cardCode === "string" ? cardCode.trim() : "";
  if (!cleanCode) return { status: "NOT_FOUND" };

  const card = await prisma.nfcCard.findUnique({
    where: { cardCode: cleanCode },
    include: { user: { include: { profile: true } } },
  });

  if (!card || !card.user) return { status: "NOT_FOUND" };
  if (!card.isEnabled || card.user.isSuspended) {
    return { status: "DISABLED", username: card.user.username, cardTitle: card.cardTitle };
  }

  if (options?.countScan !== false) {
    await prisma.nfcCard.update({
      where: { id: card.id },
      data: {
        tapCount: source === "nfc" ? { increment: 1 } : undefined,
        qrScanCount: source === "qr" ? { increment: 1 } : undefined,
        lastTappedAt: new Date(),
      },
    });
  }

  const origin = getNfcAppOrigin(requestOrigin);
  const bioUrl = `${origin}/${card.user.username}?source=${source}`;

  if (card.targetMode === "VCARD") {
    const vcf = buildVCardPayload({
      fullName: card.cardTitle || card.user.profile?.displayName || card.user.username,
      title: card.cardSubtitle || undefined,
      company: card.vcardCompany?.trim() || undefined,
      phone: card.vcardPhone?.trim() || undefined,
      email: card.vcardEmail?.trim() || undefined,
      profileUrl: `${origin}/${card.user.username}`,
    });
    return { status: "VCARD", vcf, filename: `${card.user.username}.vcf`, username: card.user.username };
  }

  if (card.targetMode === "DIRECT_URL" && card.customTargetUrl) {
    try {
      const safeUrl = validateNfcRedirectUrl(card.customTargetUrl);
      const absUrl = safeUrl.startsWith("/") ? `${origin}${safeUrl}` : safeUrl;
      return { status: "REDIRECT", url: absUrl, username: card.user.username, targetMode: "DIRECT_URL" };
    } catch {
      return { status: "REDIRECT", url: bioUrl, username: card.user.username, targetMode: "BIO_PAGE" };
    }
  }

  return { status: "REDIRECT", url: bioUrl, username: card.user.username, targetMode: "BIO_PAGE" };
}
