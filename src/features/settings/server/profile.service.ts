import { Prisma } from "@prisma/client";
import { prisma } from "@/shared/db";
import { sanitizeThumbnailUrl } from "@/shared/utils/url-sanitizer";
import { revokeAllOtherSessions } from "@/features/auth/server/session.service";
import { requirePasswordStepUp } from "@/features/auth/server/password-stepup.helper";
import { createAndSendVerificationToken } from "@/features/auth/services/email-verification.service";
import {
  ProfileSettingsInput,
  validateSettingsProfile,
} from "../validators/settings.validator";

export async function getProfileData(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      username: true,
      role: true,
      passwordHash: true,
      profile: {
        select: {
          displayName: true,
          bio: true,
          phone: true,
          location: true,
          avatarUrl: true,
          seoIndexing: true,
          metaPixelId: true,
          tiktokPixelId: true,
          googleAnalyticsId: true,
          snapchatPixelId: true,
        },
      },
    },
  });

  if (!user) throw new Error("المستخدم غير موجود");

  return {
    id: user.id,
    email: user.email,
    username: user.username,
    role: user.role,
    hasPassword: Boolean(user.passwordHash),
    displayName: user.profile?.displayName ?? "",
    bio: user.profile?.bio ?? "",
    phone: user.profile?.phone ?? "",
    location: user.profile?.location ?? "",
    avatarUrl: user.profile?.avatarUrl ?? null,
    seoIndexing: user.profile?.seoIndexing ?? true,
    metaPixelId: user.profile?.metaPixelId ?? null,
    tiktokPixelId: user.profile?.tiktokPixelId ?? null,
    googleAnalyticsId: user.profile?.googleAnalyticsId ?? null,
    snapchatPixelId: user.profile?.snapchatPixelId ?? null,
  };
}

export async function updateProfileData(
  userId: string,
  input: ProfileSettingsInput,
  currentSessionToken?: string
) {
  const validation = validateSettingsProfile(input);
  if (!validation.valid) {
    throw new Error(validation.error || "بيانات الملف الشخصي غير صالحة");
  }

  const existingEmail = await prisma.user.findFirst({
    where: { email: input.email.toLowerCase().trim(), NOT: { id: userId } },
    select: { id: true },
  });
  if (existingEmail) {
    throw new Error("البريد الإلكتروني مستخدم بالفعل من قبل حساب آخر");
  }

  const existingUsername = await prisma.user.findFirst({
    where: { username: input.username.toLowerCase().trim(), NOT: { id: userId } },
    select: { id: true },
  });
  if (existingUsername) {
    throw new Error("اسم المستخدم محجوز لحساب آخر");
  }

  let normalizedAvatarUrl: string | null | undefined = undefined;
  if (typeof input.avatarUrl !== "undefined") {
    const rawAvatar = input.avatarUrl?.trim() || "";
    if (!rawAvatar) {
      normalizedAvatarUrl = null;
    } else {
      const thumbCheck = sanitizeThumbnailUrl(rawAvatar);
      if (!thumbCheck.valid) {
        throw new Error(thumbCheck.error || "رابط الصورة الشخصية غير صالح");
      }
      normalizedAvatarUrl = thumbCheck.normalizedUrl || rawAvatar;
    }
  }

  try {
    let didChangeEmail = false;
    const nextEmail = input.email.toLowerCase().trim();

    const result = await prisma.$transaction(async (tx) => {
      const currentUser = await tx.user.findUnique({
        where: { id: userId },
        select: { email: true, passwordHash: true },
      });
      const emailChanged = Boolean(currentUser && currentUser.email !== nextEmail);
      didChangeEmail = emailChanged;
      if (emailChanged) {
        await requirePasswordStepUp(userId, input.currentPassword, currentUser?.passwordHash ?? null);
      }

      const updatedUser = await tx.user.update({
        where: { id: userId },
        data: {
          email: nextEmail,
          username: input.username.toLowerCase().trim(),
          ...(emailChanged ? { emailVerified: null } : {}),
        },
      });

      if (emailChanged) {
        await tx.securityAuditLog?.create?.({
          data: {
            userId,
            eventType: "EMAIL_CHANGE",
            details: { previousEmail: currentUser?.email ?? null, nextEmail },
          },
        });
      }

      const updatedProfile = await tx.profile.upsert({
        where: { userId },
        create: {
          userId,
          displayName: input.displayName.trim(),
          bio: input.bio?.trim() ?? null,
          avatarUrl: normalizedAvatarUrl ?? null,
          phone: input.phone?.trim() ?? null,
          location: input.location?.trim() ?? null,
          seoIndexing: input.seoIndexing ?? true,
          metaPixelId: input.metaPixelId?.trim() || null,
          tiktokPixelId: input.tiktokPixelId?.trim() || null,
          googleAnalyticsId: input.googleAnalyticsId?.trim() || null,
          snapchatPixelId: input.snapchatPixelId?.trim() || null,
        },
        update: {
          displayName: input.displayName.trim(),
          bio: input.bio?.trim() ?? null,
          ...(typeof normalizedAvatarUrl !== "undefined" ? { avatarUrl: normalizedAvatarUrl } : {}),
          phone: input.phone?.trim() ?? null,
          location: input.location?.trim() ?? null,
          ...(typeof input.seoIndexing === "boolean" ? { seoIndexing: input.seoIndexing } : {}),
          metaPixelId: input.metaPixelId?.trim() || null,
          tiktokPixelId: input.tiktokPixelId?.trim() || null,
          googleAnalyticsId: input.googleAnalyticsId?.trim() || null,
          snapchatPixelId: input.snapchatPixelId?.trim() || null,
        },
      });

      return {
        email: updatedUser.email,
        username: updatedUser.username,
        displayName: updatedProfile.displayName,
        bio: updatedProfile.bio,
        avatarUrl: updatedProfile.avatarUrl,
        phone: updatedProfile.phone,
        location: updatedProfile.location,
        seoIndexing: updatedProfile.seoIndexing,
        metaPixelId: updatedProfile.metaPixelId,
        tiktokPixelId: updatedProfile.tiktokPixelId,
        googleAnalyticsId: updatedProfile.googleAnalyticsId,
        snapchatPixelId: updatedProfile.snapchatPixelId,
      };
    });

    if (didChangeEmail && currentSessionToken) {
      await revokeAllOtherSessions(userId, currentSessionToken).catch(() => {});
    }

    let verificationEmailSent = false;
    if (didChangeEmail) {
      const verificationRes = await createAndSendVerificationToken(result.email).catch(() => ({
        sent: false,
      }));
      verificationEmailSent = verificationRes.sent;
    }

    return {
      ...result,
      emailChanged: didChangeEmail,
      verificationEmailSent,
    };
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new Error("البريد الإلكتروني أو اسم المستخدم مستخدم بالفعل");
    }
    throw err;
  }
}
