import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import prisma from "@/shared/db/prisma";
import { validateRegistrationInput } from "@/features/auth/validators/auth.validator";
import { hashPassword } from "@/shared/lib/password";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { recordReferralAttribution } from "@/features/affiliate/server/affiliate.service";
import { getPlatformSettingsAsync } from "@/features/admin/services/admin.service";
import { createAndSendVerificationToken } from "@/features/auth/services/email-verification.service";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getCommercialApiCopy } from "@/shared/i18n/utils/commerce-api-i18n";

function readCookieValue(cookieHeader: string | null, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  const match = cookieHeader
    .split(";")
    .map((p) => p.trim())
    .find((p) => p.startsWith(`${name}=`));
  if (!match) return undefined;
  const raw = match.slice(name.length + 1);
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export async function POST(request: Request) {
  try {
    const limited = await enforceRateLimitAsync(request, "auth_register", {
      maxAttempts: 10,
      windowMs: 15 * 60 * 1000,
    });
    if (limited) return limited;

    const rawBody = await request.json().catch(() => ({}));
    const body = rawBody && typeof rawBody === "object" ? rawBody : {};
    const reqLocale = resolveApiLocale(request, typeof body.locale === "string" ? body.locale : undefined);
    const copy = getCommercialApiCopy(reqLocale);

    if (!(await getPlatformSettingsAsync()).allowRegistration) {
      return NextResponse.json(
        { success: false, errors: [copy.regClosed] },
        { status: 403 }
      );
    }

    const email = typeof body.email === "string" ? body.email : "";
    const password = typeof body.password === "string" ? body.password : "";
    const username = typeof body.username === "string" ? body.username : "";
    const displayName = typeof body.displayName === "string" ? body.displayName : "";
    const referralCode = body.referralCode;
    const rawRef =
      (typeof referralCode === "string" && referralCode.trim()) ||
      readCookieValue(request.headers.get("cookie"), "anlinks_ref");

    const validation = validateRegistrationInput({
      email,
      password,
      username,
      displayName,
    });

    if (!validation.valid) {
      return NextResponse.json(
        { success: false, errors: validation.errors },
        { status: 400 }
      );
    }

    const cleanEmail = email.toLowerCase().trim();
    const cleanUsername = username.toLowerCase().trim();

    const existingEmail = await prisma.user.findUnique({
      where: { email: cleanEmail },
    });
    if (existingEmail) {
      return NextResponse.json(
        { success: false, errors: [copy.emailExists] },
        { status: 409 }
      );
    }

    const existingUsername = await prisma.user.findUnique({
      where: { username: cleanUsername },
    });
    if (existingUsername) {
      return NextResponse.json(
        { success: false, errors: [copy.usernameTaken] },
        { status: 409 }
      );
    }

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
      include: {
        profile: true,
      },
    });

    if (rawRef) {
      await recordReferralAttribution(newUser.id, rawRef).catch((err) =>
        console.error("Referral attribution error on register:", err)
      );
    }

    const verificationResult = await createAndSendVerificationToken(newUser.email, reqLocale).catch(
      (err) => {
        console.error("Email verification dispatch error on register:", err);
        return { sent: false };
      }
    );

    return NextResponse.json(
      {
        success: true,
        requiresEmailVerification: true,
        verificationEmailSent: verificationResult.sent,
        user: {
          id: newUser.id,
          email: newUser.email,
          username: newUser.username,
          displayName: newUser.profile?.displayName,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    const fallbackCopy = getCommercialApiCopy(resolveApiLocale(request));
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json(
        { success: false, errors: [fallbackCopy.duplicateAccount] },
        { status: 409 }
      );
    }
    console.error("Registration error:", error);
    return NextResponse.json(
      { success: false, errors: [fallbackCopy.registerErr] },
      { status: 500 }
    );
  }
}
