import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import {
  CustomDomainQuotaError,
  getUserCustomDomain,
  setCustomDomain,
  verifyCustomDomain,
  removeCustomDomain,
} from "@/features/domains/server";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";
import { resolveServiceErrorResponse } from "@/shared/lib/service-error";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getStudioApiCopy } from "@/shared/i18n/utils/studio-api-i18n";

export async function GET(req: NextRequest) {
  const locale = resolveApiLocale(req);
  const t = getStudioApiCopy(locale);
  const cnameNameHint =
    locale === "en" ? "@ (or subdomain)" : locale === "fr" ? "@ (ou sous-domaine)" : "@ (أو النطاق الفرعي)";
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const domainData = await getUserCustomDomain(session.user.id);

    return NextResponse.json({
      success: true,
      data: {
        customDomain: domainData?.customDomain || null,
        domainVerified: domainData?.domainVerified || false,
        verificationToken: domainData?.domainVerificationToken || null,
        domainVerifiedAt: domainData?.domainVerifiedAt || null,
        instructions: {
          cname: {
            type: "CNAME",
            name: cnameNameHint,
            target: "cname.anlinks.dev",
          },
          txt: {
            type: "TXT",
            name: "@",
            value: domainData?.domainVerificationToken
              ? `anlinks-verification=${domainData.domainVerificationToken}`
              : null,
          },
        },
      },
    });
  } catch (error: unknown) {
    return safeApiErrorResponse(error, t.domainFetchErr, 500, "Custom domain GET error");
  }
}

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const locale = resolveApiLocale(req);
  const t = getStudioApiCopy(locale);

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const limited = await enforceRateLimitAsync(
      req,
      "custom_domain_mutate",
      { maxAttempts: 15, windowMs: 60 * 1000 },
      session.user.id
    );
    if (limited) return limited;

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ success: false, error: t.invalidRequest }, { status: 400 });
    }
    const { domain } = body;

    if (!domain) {
      return NextResponse.json({ success: false, error: t.domainReq }, { status: 400 });
    }

    const result = await setCustomDomain(session.user.id, domain);

    return NextResponse.json({
      success: true,
      message: t.domainSavedOk,
      data: result,
    });
  } catch (error: unknown) {
    const fallbackStatus = error instanceof CustomDomainQuotaError ? error.status : 400;
    const resolved = resolveServiceErrorResponse(error, locale, t.domainSaveErr, fallbackStatus);
    return NextResponse.json({ success: false, error: resolved.message }, { status: resolved.status });
  }
}

export async function PUT(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const locale = resolveApiLocale(req);
  const t = getStudioApiCopy(locale);

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const limited = await enforceRateLimitAsync(
      req,
      "custom_domain_mutate",
      { maxAttempts: 15, windowMs: 60 * 1000 },
      session.user.id
    );
    if (limited) return limited;

    const result = await verifyCustomDomain(session.user.id);

    if (result.verified) {
      return NextResponse.json({
        success: true,
        verified: true,
        message: t.domainVerifiedOk,
        data: result,
      });
    }

    return NextResponse.json(
      {
        success: false,
        verified: false,
        error: result.reason || t.domainDnsPending,
      },
      { status: 422 }
    );
  } catch (error: unknown) {
    const fallbackStatus = error instanceof CustomDomainQuotaError ? error.status : 400;
    const resolved = resolveServiceErrorResponse(error, locale, t.domainVerifyErr, fallbackStatus);
    return NextResponse.json({ success: false, error: resolved.message }, { status: resolved.status });
  }
}

export async function DELETE(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const t = getStudioApiCopy(resolveApiLocale(req));

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const limited = await enforceRateLimitAsync(
      req,
      "custom_domain_mutate",
      { maxAttempts: 15, windowMs: 60 * 1000 },
      session.user.id
    );
    if (limited) return limited;

    await removeCustomDomain(session.user.id);

    return NextResponse.json({
      success: true,
      message: t.domainDeletedOk,
    });
  } catch (error: unknown) {
    return safeApiErrorResponse(error, t.domainDeleteErr, 500, "Custom domain DELETE error");
  }
}
