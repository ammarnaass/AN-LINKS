import { prisma } from "@/shared/db";
import { sanitizeThumbnailUrl } from "@/shared/utils/url-sanitizer";
import {
  ProfileSettingsInput,
  validateSettingsProfile,
} from "../validators/settings.validator";

export async function validateAndNormalizeProfileUpdate(
  userId: string,
  input: ProfileSettingsInput
): Promise<{
  nextEmail: string;
  nextUsername: string;
  normalizedAvatarUrl: string | null | undefined;
}> {
  const validation = validateSettingsProfile(input);
  if (!validation.valid) {
    throw new Error(validation.error || "بيانات الملف الشخصي غير صالحة");
  }

  const nextEmail = input.email.toLowerCase().trim();
  const nextUsername = input.username.toLowerCase().trim();

  const existingEmail = await prisma.user.findFirst({
    where: { email: nextEmail, NOT: { id: userId } },
    select: { id: true },
  });
  if (existingEmail) {
    throw new Error("البريد الإلكتروني مستخدم بالفعل من قبل حساب آخر");
  }

  const existingUsername = await prisma.user.findFirst({
    where: { username: nextUsername, NOT: { id: userId } },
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

  return { nextEmail, nextUsername, normalizedAvatarUrl };
}
