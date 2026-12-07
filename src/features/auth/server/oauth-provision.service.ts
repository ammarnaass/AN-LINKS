import crypto from "crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/shared/db";
import { isUsernameReserved } from "@/shared/utils/reserved-usernames";
import { sanitizeThumbnailUrl } from "@/shared/utils/url-sanitizer";
import { getPlatformSettingsAsync } from "@/features/admin/services/admin.service";
import { recordReferralAttribution } from "@/features/affiliate/server/affiliate.service";
import { hasBoundOAuthIdentity, recordOAuthIdentityLink } from "./oauth-identity-link.helper";

export interface ProvisionedOAuthUser {
  id: string;
  email: string;
  username: string;
  role: string;
  name: string;
  image?: string | null;
}

export interface ProvisionOAuthOptions {
  emailVerified?: boolean;
  provider?: string;
  providerAccountId?: string;
}

export type ProvisionOAuthFailureReason =
  | "MISSING_EMAIL"
  | "SUSPENDED"
  | "ACCOUNT_DELETED"
  | "ACCOUNT_NOT_LINKED"
  | "REGISTRATION_DISABLED"
  | "CONFLICT";

export type ProvisionOAuthResult =
  | { ok: true; user: ProvisionedOAuthUser }
  | { ok: false; reason: ProvisionOAuthFailureReason };

function sanitizeUsernameBase(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 16);
  return cleaned.length >= 3 ? cleaned : `creator_${cleaned || "user"}`;
}

async function generateUniqueUsername(email: string): Promise<string> {
  const localPart = email.split("@")[0] || "creator";
  const base = sanitizeUsernameBase(localPart);

  for (let attempt = 0; attempt < 8; attempt++) {
    const candidate =
      attempt === 0
        ? base
        : `${base.slice(0, 14)}_${crypto.randomBytes(2).toString("hex")}`;

    if (isUsernameReserved(candidate)) continue;

    const existing = await prisma.user.findUnique({
      where: { username: candidate },
      select: { id: true },
    });
    if (!existing) return candidate;
  }

  return `creator_${crypto.randomUUID().replace(/-/g, "").slice(0, 10)}`;
}

/**
 * Finds or provisions a local User and Profile record for verified OAuth logins,
 * returning a structured rejection reason so signIn can distinguish unlinked accounts from suspensions.
 */
export async function provisionOAuthUserWithReason(
  email?: string | null,
  name?: string | null,
  image?: string | null,
  referralCode?: string | null,
  options?: ProvisionOAuthOptions
): Promise<ProvisionOAuthResult> {
  if (!email) return { ok: false, reason: "MISSING_EMAIL" };
  const cleanEmail = email.toLowerCase().trim();

  const existing = await prisma.user.findUnique({
    where: { email: cleanEmail },
    include: { profile: true },
  });

  if (existing) {
    if (existing.isDeleted) return { ok: false, reason: "ACCOUNT_DELETED" };
    if (existing.isSuspended) return { ok: false, reason: "SUSPENDED" };

    const alreadyBound = await hasBoundOAuthIdentity(
      existing.id,
      options?.provider,
      options?.providerAccountId,
      cleanEmail
    );

    if (!alreadyBound) {
      // Security guard: require BOTH provider email verification AND local verified email before auto-linking,
      // closing unverified pre-hijack via password accounts or modified OAuth emails.
      if (options?.emailVerified !== true || !existing.emailVerified) {
        return { ok: false, reason: "ACCOUNT_NOT_LINKED" };
      }
      await recordOAuthIdentityLink(existing.id, options?.provider, options?.providerAccountId, cleanEmail);
    }

    return {
      ok: true,
      user: {
        id: existing.id,
        email: existing.email,
        username: existing.username,
        role: existing.role,
        name: existing.profile?.displayName ?? existing.username,
        image: existing.profile?.avatarUrl ?? image,
      },
    };
  }

  const platformSettings = await getPlatformSettingsAsync();
  if (!platformSettings.allowRegistration) {
    return { ok: false, reason: "REGISTRATION_DISABLED" };
  }

  let resolvedRef = referralCode?.trim() || undefined;
  if (!resolvedRef) {
    try {
      const { cookies } = await import("next/headers");
      resolvedRef = (await cookies()).get("anlinks_ref")?.value?.trim() || undefined;
    } catch {
      // Outside Next.js request store (e.g. unit tests)
    }
  }

  const thumbCheck = image ? sanitizeThumbnailUrl(image) : null;
  const safeAvatarUrl = thumbCheck?.valid ? (thumbCheck.normalizedUrl || image) : null;

  let created: {
    id: string;
    email: string;
    username: string;
    role: string;
    profile: { displayName: string; avatarUrl: string | null } | null;
  } | null = null;

  for (let attempt = 0; attempt < 3; attempt++) {
    const username = await generateUniqueUsername(cleanEmail);
    const displayName = (name && name.trim()) || username;
    try {
      created = await prisma.user.create({
        data: {
          email: cleanEmail,
          username,
          role: "USER",
          emailVerified: options?.emailVerified ? new Date() : null,
          profile: {
            create: { displayName, avatarUrl: safeAvatarUrl, themeKey: "layanDark", isPublished: true },
          },
        },
        include: { profile: true },
      });
      break;
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        if (attempt === 2) return { ok: false, reason: "CONFLICT" };
        continue;
      }
      throw err;
    }
  }

  if (!created) return { ok: false, reason: "CONFLICT" };

  await recordOAuthIdentityLink(created.id, options?.provider, options?.providerAccountId, cleanEmail);

  if (resolvedRef) {
    await recordReferralAttribution(created.id, resolvedRef).catch((err) =>
      console.error("OAuth referral attribution error:", err)
    );
  }

  return {
    ok: true,
    user: {
      id: created.id,
      email: created.email,
      username: created.username,
      role: created.role,
      name: created.profile?.displayName ?? created.username,
      image: created.profile?.avatarUrl,
    },
  };
}

/** Backward-compatible wrapper returning the provisioned user or null on rejection. */
export async function provisionOAuthUser(
  email?: string | null,
  name?: string | null,
  image?: string | null,
  referralCode?: string | null,
  options?: ProvisionOAuthOptions
): Promise<ProvisionedOAuthUser | null> {
  const result = await provisionOAuthUserWithReason(email, name, image, referralCode, options);
  return result.ok ? result.user : null;
}
