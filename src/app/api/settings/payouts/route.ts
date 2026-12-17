import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { PasswordStepUpError, requirePasswordStepUp } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";
import { getActiveCurrencyCatalog, toPublicCurrencyDTO } from "@/shared/server/currency-catalog.server";
import { CURRENCY_COOKIE_NAME, resolveEffectiveCurrencyAsync } from "@/shared/server/currency-preference.server";
import {
  getPayoutBalance,
  getPayoutHistory,
  getPayoutProfile,
  requestPayout,
  updatePayoutProfile,
  userHasPasswordForPayouts,
} from "@/features/settings/server";
import { getCreatorAffiliateSummary } from "@/features/affiliate/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getSettingsApiCopy } from "@/shared/i18n/utils/settings-api-i18n";

export async function GET(req: NextRequest) {
  const t = getSettingsApiCopy(resolveApiLocale(req));
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });

    const catalog = await getActiveCurrencyCatalog();
    const explicitCurr = req.nextUrl.searchParams.get("currency")?.trim().toUpperCase();
    const resolution = explicitCurr
      ? null
      : await resolveEffectiveCurrencyAsync({
          catalog,
          userId: session.user.id,
          cookieCurrency: req.cookies.get(CURRENCY_COOKIE_NAME)?.value || null,
          headers: req.headers,
        });
    const reqCurrency = explicitCurr || resolution?.effectiveCurrency || catalog.baseCurrency;
    const [profile, balance, history, affiliate, hasPassword] = await Promise.all([
      getPayoutProfile(session.user.id),
      getPayoutBalance(session.user.id, reqCurrency),
      getPayoutHistory(session.user.id),
      getCreatorAffiliateSummary(session.user.id),
      userHasPasswordForPayouts(session.user.id),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        profile,
        balance,
        history,
        affiliate,
        hasPassword,
        baseCurrency: catalog.baseCurrency,
        currencies: catalog.currencies.map(toPublicCurrencyDTO),
      },
    });
  } catch (err: unknown) {
    return safeApiErrorResponse(err, t.payoutsFetchErr, 500, "Settings payouts GET error");
  }
}

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const t = getSettingsApiCopy(resolveApiLocale(req));

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });

    const limited = await enforceRateLimitAsync(
      req,
      "settings_payouts",
      { maxAttempts: 10, windowMs: 60 * 1000 },
      session.user.id
    );
    if (limited) return limited;

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") return NextResponse.json({ success: false, error: t.invalidRequest }, { status: 400 });
    const { action, iban, beneficiaryName, amount, currentPassword } = body;

    if (action === "update-iban") {
      const existingProfile = await getPayoutProfile(session.user.id);
      const cleanIncomingIban = typeof iban === "string" ? iban.replace(/\s+/g, "").toUpperCase() : "";
      if (!existingProfile?.iban || existingProfile.iban !== cleanIncomingIban) {
        await requirePasswordStepUp(session.user.id, currentPassword);
      }
      const updated = await updatePayoutProfile(session.user.id, iban, beneficiaryName);
      return NextResponse.json({ success: true, data: updated, message: t.payoutBankSavedOk });
    }

    if (action === "withdraw") {
      const payout = await requestPayout(session.user.id, Number(amount), {
        currency: typeof body.currency === "string" ? body.currency : undefined,
        payoutRail: body.payoutRail === "SARIE_INSTANT" ? "SARIE_INSTANT" : "MANUAL",
      });
      return NextResponse.json({ success: true, data: payout, message: t.payoutRequestedOk });
    }

    return NextResponse.json({ success: false, error: t.invalidAction }, { status: 400 });
  } catch (err: unknown) {
    const status = err instanceof PasswordStepUpError ? err.status : 400;
    const msg = err instanceof Error ? err.message : t.payoutProcessErr;
    return NextResponse.json({ success: false, error: msg }, { status });
  }
}
