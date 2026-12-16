import { NextRequest, NextResponse } from "next/server";
import { fetchActivePlansAndCurrenciesForCountry } from "@/features/subscriptions/server";
import { resolvePlatformTaxConfig } from "@/shared/lib/zatca-tlv";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getCommercialApiCopy } from "@/shared/i18n/utils/commerce-api-i18n";

export async function GET(request: NextRequest) {
  const reqLocale = resolveApiLocale(request);
  const copy = getCommercialApiCopy(reqLocale);
  try {
    const searchCountry = request.nextUrl.searchParams.get("country");
    const cfCountry = request.headers.get("cf-ipcountry");
    const vercelCountry = request.headers.get("x-vercel-ip-country");
    const country = (searchCountry || cfCountry || vercelCountry || "SA").trim().toUpperCase();

    const { baseCurrency, currency, currencies, plans } = await fetchActivePlansAndCurrenciesForCountry(country, reqLocale);
    const taxCfg = resolvePlatformTaxConfig();
    const vatRate = taxCfg.vatNumber ? taxCfg.vatRate : 0;

    return NextResponse.json({
      success: true,
      country,
      baseCurrency,
      currency,
      currencies,
      vatRate,
      plans,
    });
  } catch (error) {
    console.error("Error fetching subscription plans:", error);
    return NextResponse.json(
      { success: false, error: copy.plansFetchErr },
      { status: 500 }
    );
  }
}
