import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { recordReferralAttribution } from "@/features/affiliate/server";
import { getPlatformSettingsAsync } from "@/features/admin/server";
import { registerCreatorAccount, sendRegistrationVerificationSafe } from "@/features/auth/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getCommercialApiCopy } from "@/shared/i18n/utils/commerce-api-i18n";

function readCookieValue(cookieHeader: string | null, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  const match = cookieHeader.split(";").map((p) => p.trim()).find((p) => p.startsWith(`${name}=`));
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
    const limited = await enforceRateLimitAsync(request, "auth_register", { maxAttempts: 10, windowMs: 15 * 60 * 1000 });
    if (limited) return limited;

    const rawBody = await request.json().catch(() => ({}));
    const body = rawBody && typeof rawBody === "object" ? rawBody : {};
    const reqLocale = resolveApiLocale(request, typeof body.locale === "string" ? body.locale : undefined);
    const copy = getCommercialApiCopy(reqLocale);

    if (!(await getPlatformSettingsAsync()).allowRegistration) {
      return NextResponse.json({ success: false, errors: [copy.regClosed] }, { status: 403 });
    }

    const rawRef =
      (typeof body.referralCode === "string" && body.referralCode.trim()) ||
      readCookieValue(request.headers.get("cookie"), "anlinks_ref");

    const regResult = await registerCreatorAccount({
      email: typeof body.email === "string" ? body.email : "",
      password: typeof body.password === "string" ? body.password : "",
      username: typeof body.username === "string" ? body.username : "",
      displayName: typeof body.displayName === "string" ? body.displayName : "",
      reqLocale,
      copy,
    });
    if ("body" in regResult) {
      return NextResponse.json(regResult.body, { status: regResult.status });
    }

    const { newUser } = regResult;
    if (rawRef) {
      await recordReferralAttribution(newUser.id, rawRef).catch((err) =>
        console.error("Referral attribution error on register:", err)
      );
    }

    const verificationEmailSent = await sendRegistrationVerificationSafe(newUser.email, reqLocale);
    return NextResponse.json(
      {
        success: true,
        requiresEmailVerification: true,
        verificationEmailSent,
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
      return NextResponse.json({ success: false, errors: [fallbackCopy.duplicateAccount] }, { status: 409 });
    }
    console.error("Registration error:", error);
    return NextResponse.json({ success: false, errors: [fallbackCopy.registerErr] }, { status: 500 });
  }
}
