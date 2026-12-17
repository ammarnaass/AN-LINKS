import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { normalizeCurrencyCode } from "@/shared/lib/money";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { getActiveCurrencyCatalog } from "@/shared/server/currency-catalog.server";
import {
  CURRENCY_COOKIE_NAME,
  persistUserPreferredCurrency,
} from "@/shared/server/currency-preference.server";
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
  const requested = typeof body.currency === "string" ? normalizeCurrencyCode(body.currency) : "";

  if (!requested) {
    return NextResponse.json(
      {
        success: false,
        error: copy.currencyCodeReq,
      },
      { status: 400 }
    );
  }

  const catalog = await getActiveCurrencyCatalog();
  const matched = catalog.currencies.find((c) => c.code === requested && c.isActive);
  if (!matched) {
    return NextResponse.json(
      {
        success: false,
        error: copy.currencyNotActive,
      },
      { status: 400 }
    );
  }

  const session = await getServerSession(authOptions).catch(() => null);
  if (session?.user?.id) {
    await persistUserPreferredCurrency(session.user.id, matched.code);
  }

  const res = NextResponse.json({
    success: true,
    currency: matched.code,
    baseCurrency: catalog.baseCurrency,
  });
  res.cookies.set(CURRENCY_COOKIE_NAME, matched.code, {
    path: "/",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365,
  });
  return res;
}
