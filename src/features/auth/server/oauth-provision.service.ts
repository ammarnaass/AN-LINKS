import { Prisma } from "@prisma/client";
import { prisma } from "@/shared/db";
import { sanitizeThumbnailUrl } from "@/shared/utils/url-sanitizer";
import { getPlatformSettingsAsync } from "@/shared/server";
import { recordReferralAttribution } from "@/features/affiliate/server";
import { hasBoundOAuthIdentity, recordOAuthIdentityLink } from "./oauth-identity-link.helper";
import {
  type ProvisionOAuthFailureReason,
  type ProvisionOAuthOptions,
  type ProvisionOAuthResult,
  type ProvisionedOAuthUser,
  generateUniqueUsername,
  resolveOAuthReferralCode,
} from "./oauth-username.helper";

export type {
  ProvisionOAuthFailureReason,
  ProvisionOAuthOptions,
  ProvisionOAuthResult,
  ProvisionedOAuthUser,
};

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

  const resolvedRef = await resolveOAuthReferralCode(referralCode);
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
