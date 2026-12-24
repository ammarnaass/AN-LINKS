import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { fetchActivePlansAndCurrenciesForCountry } from "@/features/subscriptions/server";
import { CURRENCY_COOKIE_NAME, getAuthenticCountryFromHeaders } from "@/shared/server/currency-preference.server";
import { resolvePlatformTaxConfig } from "@/shared/lib/zatca-tlv";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getCommercialApiCopy } from "@/shared/i18n/utils/commerce-api-i18n";

export async function GET(request: NextRequest) {
  const reqLocale = resolveApiLocale(request);
  const copy = getCommercialApiCopy(reqLocale);
  try {
    const searchCountry = request.nextUrl.searchParams.get("country")?.trim().toUpperCase() || null;
    const country = searchCountry || getAuthenticCountryFromHeaders(request.headers);
    const cookieCurrency = request.cookies.get(CURRENCY_COOKIE_NAME)?.value || null;
    const session = await Promise.resolve(getServerSession(authOptions)).catch(() => null);

    const { baseCurrency, suggestedCurrency, currency, currencies, plans, gateways } =
      await fetchActivePlansAndCurrenciesForCountry(country, reqLocale, {
        userId: session?.user?.id,
        cookieCurrency,
        headers: request.headers,
      });
    const taxCfg = resolvePlatformTaxConfig();
    const vatRate = taxCfg.vatNumber ? taxCfg.vatRate : 0;

    return NextResponse.json({
      success: true,
      country,
      baseCurrency,
      suggestedCurrency,
      currency,
      currencies,
      vatRate,
      plans,
      gateways,
    });
  } catch (error) {
    console.error("Error fetching subscription plans:", error);
    return NextResponse.json(
      { success: false, error: copy.plansFetchErr },
      { status: 500 }
    );
  }
}
