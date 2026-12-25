import { Prisma } from "@prisma/client";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import type { getCommercialApiCopy } from "@/shared/i18n/utils/commerce-api-i18n";
import { recordReferralAttribution } from "@/features/affiliate/server";
import { registerCreatorAccount, sendRegistrationVerificationSafe } from "./register-user.service";

type CommercialApiCopy = ReturnType<typeof getCommercialApiCopy>;

export interface RegisterApiOutcome {
  status: number;
  payload: unknown;
}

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

/** Create a creator account, attribute referral cookie/code, and send verification email. */
export async function registerAccountForRequest(params: {
  body: Record<string, unknown>;
  cookieHeader: string | null;
  reqLocale: Locale;
  copy: CommercialApiCopy;
}): Promise<RegisterApiOutcome> {
  const { body, cookieHeader, reqLocale, copy } = params;
  const rawRef =
    (typeof body.referralCode === "string" && body.referralCode.trim()) ||
    readCookieValue(cookieHeader, "anlinks_ref");

  const regResult = await registerCreatorAccount({
    email: typeof body.email === "string" ? body.email : "",
    password: typeof body.password === "string" ? body.password : "",
    username: typeof body.username === "string" ? body.username : "",
    displayName: typeof body.displayName === "string" ? body.displayName : "",
    reqLocale,
    copy,
  });
  if ("body" in regResult) {
    return { status: regResult.status, payload: regResult.body };
  }

  const { newUser } = regResult;
  if (rawRef) {
    await recordReferralAttribution(newUser.id, rawRef).catch((err) =>
      console.error("Referral attribution error on register:", err)
    );
  }

  const verificationEmailSent = await sendRegistrationVerificationSafe(newUser.email, reqLocale);
  return {
    status: 201,
    payload: {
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
  };
}

/** Map registration failures to the localized HTTP response payload. */
export function mapRegistrationError(
  error: unknown,
  fallbackCopy: CommercialApiCopy
): RegisterApiOutcome {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    return { status: 409, payload: { success: false, errors: [fallbackCopy.duplicateAccount] } };
  }
  console.error("Registration error:", error);
  return { status: 500, payload: { success: false, errors: [fallbackCopy.registerErr] } };
}
