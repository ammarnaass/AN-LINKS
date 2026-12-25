import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { CURRENCY_COOKIE_NAME } from "@/shared/server/currency-preference.server";
import { selectCurrencyForRequest } from "@/features/settings/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getCommercialApiCopy } from "@/shared/i18n/utils/commerce-api-i18n";

/** Persists a visitor or signed-in user's explicit display currency in cookie + DB. */
export async function POST(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;

  const limited = await enforceRateLimitAsync(request, "currency_select", {
    maxAttempts: 60,
    windowMs: 60 * 1000,
  });
  if (limited) return limited;

  const reqLocale = resolveApiLocale(request);
  const copy = getCommercialApiCopy(reqLocale);
  const body = (await request.json().catch(() => ({}))) as { currency?: unknown };

  const outcome = await selectCurrencyForRequest({ body, copy });
  const res = NextResponse.json(outcome.payload, { status: outcome.status });
  if (outcome.currencyCookie) {
    res.cookies.set(CURRENCY_COOKIE_NAME, outcome.currencyCookie, {
      path: "/",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 365,
    });
  }
  return res;
}
