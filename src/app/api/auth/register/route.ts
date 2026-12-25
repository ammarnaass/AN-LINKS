import { NextResponse } from "next/server";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { getPlatformSettingsAsync } from "@/features/admin/server";
import { mapRegistrationError, registerAccountForRequest } from "@/features/auth/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getCommercialApiCopy } from "@/shared/i18n/utils/commerce-api-i18n";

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

    const outcome = await registerAccountForRequest({
      body: body as Record<string, unknown>,
      cookieHeader: request.headers.get("cookie"),
      reqLocale,
      copy,
    });
    return NextResponse.json(outcome.payload, { status: outcome.status });
  } catch (error) {
    const fallbackCopy = getCommercialApiCopy(resolveApiLocale(request));
    const outcome = mapRegistrationError(error, fallbackCopy);
    return NextResponse.json(outcome.payload, { status: outcome.status });
  }
}
