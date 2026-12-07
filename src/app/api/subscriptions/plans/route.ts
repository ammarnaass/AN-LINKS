import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/shared/db";
import { resolvePlatformTaxConfig } from "@/features/payments/services/zatca-tlv.service";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getCommercialApiCopy } from "@/shared/i18n/utils/commerce-api-i18n";

export async function GET(request: NextRequest) {
  const reqLocale = resolveApiLocale(request);
  const copy = getCommercialApiCopy(reqLocale);
  try {
    // 1. Resolve country from query param, Cloudflare header, Vercel header, or fallback to "SA"
    const searchCountry = request.nextUrl.searchParams.get("country");
    const cfCountry = request.headers.get("cf-ipcountry");
    const vercelCountry = request.headers.get("x-vercel-ip-country");

    const country = (searchCountry || cfCountry || vercelCountry || "SA").trim().toUpperCase();

    // 2. Query active currencies
    const activeCurrencies = await prisma.currencyConfig.findMany({
      where: { isActive: true },
    });

    // 3. Find matching currency:
    let selectedCurrency = activeCurrencies.find((curr) =>
      curr.autoDetectCountries?.some((c) => c.trim().toUpperCase() === country)
    );
    if (!selectedCurrency) {
      selectedCurrency = activeCurrencies.find((curr) => curr.isBaseCurrency);
    }
    if (!selectedCurrency) {
      selectedCurrency = activeCurrencies.find((curr) => curr.code.toUpperCase() === "SAR");
    }

    const currency = selectedCurrency
      ? {
          code: selectedCurrency.code,
          symbol:
            reqLocale !== "ar" && selectedCurrency.code.toUpperCase() === "SAR"
              ? "SAR"
              : selectedCurrency.symbol,
          exchangeRateToUSD: selectedCurrency.exchangeRateToUSD,
        }
      : {
          code: "SAR",
          symbol: reqLocale === "ar" ? "ر.س" : "SAR",
          exchangeRateToUSD: 3.7508,
        };

    // 4. Fetch active plans ordered by sortOrder asc with prices and quotas
    const plans = await prisma.subscriptionPlan.findMany({
      where: { isActive: true },
      include: {
        prices: true,
        quotas: true,
      },
      orderBy: { sortOrder: "asc" },
    });

    const taxCfg = resolvePlatformTaxConfig();
    const vatRate = taxCfg.vatNumber ? taxCfg.vatRate : 0;

    return NextResponse.json({
      success: true,
      country,
      currency,
      vatRate,
      plans,
    });
  } catch (error) {
    console.error("Error fetching subscription plans:", error);
    return NextResponse.json(
      {
        success: false,
        error: copy.plansFetchErr,
      },
      { status: 500 }
    );
  }
}
