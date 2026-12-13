import { prisma } from "@/shared/db";
import { hashPassword } from "@/shared/lib/password";
import { validateRegistrationInput } from "../validators/auth.validator";
import { createAndSendVerificationToken } from "./email-verification.service";
import type { Locale } from "@/shared/i18n/types/i18n.types";

/** Create a new creator user + published default bio profile and dispatch verification email. */
export async function registerCreatorAccount(params: {
  email: string;
  password: string;
  username: string;
  displayName: string;
  reqLocale: Locale;
  copy: { emailExists: string; usernameTaken: string; defaultBio: string };
}) {
  const { email, password, username, displayName, reqLocale, copy } = params;

  const validation = validateRegistrationInput({ email, password, username, displayName });
  if (!validation.valid) {
    return { status: 400 as const, body: { success: false, errors: validation.errors } };
  }

  const cleanEmail = email.toLowerCase().trim();
  const cleanUsername = username.toLowerCase().trim();

  const [existingEmail, existingUsername] = await Promise.all([
    prisma.user.findUnique({ where: { email: cleanEmail } }),
    prisma.user.findUnique({ where: { username: cleanUsername } }),
  ]);

  if (existingEmail) return { status: 409 as const, body: { success: false, errors: [copy.emailExists] } };
  if (existingUsername) return { status: 409 as const, body: { success: false, errors: [copy.usernameTaken] } };

  const passwordHash = await hashPassword(password);
  const newUser = await prisma.user.create({
    data: {
      email: cleanEmail,
      passwordHash,
      username: cleanUsername,
      preferredLocale: reqLocale,
      profile: {
        create: {
          displayName: displayName.trim(),
          bio: copy.defaultBio,
          themeKey: "layanDark",
          accentColor: "#4edea3",
          buttonStyle: "filled",
          borderRadius: "rounded-xl",
          font: reqLocale === "ar" ? "Cairo" : "Inter",
          isPublished: true,
        },
      },
    },
    include: { profile: true },
  });

  return { status: 201 as const, newUser };
}

/** Dispatch initial email verification token safely without failing registration on mailer outage. */
export async function sendRegistrationVerificationSafe(email: string, reqLocale: Locale): Promise<boolean> {
  const result = await createAndSendVerificationToken(email, reqLocale).catch((err) => {
    console.error("Email verification dispatch error on register:", err);
    return { sent: false };
  });
  return Boolean(result.sent);
}

/** Check whether a normalized username slug already exists in User table. */
export async function isUsernameRegistered(cleanUsername: string): Promise<boolean> {
  const existing = await prisma.user.findUnique({
    where: { username: cleanUsername },
    select: { id: true },
  });
  return Boolean(existing);
}
