import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/shared/db";
import { detectVisitorCurrency } from "@/features/subscriptions/server";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getCommercialApiCopy } from "@/shared/i18n/utils/commerce-api-i18n";

export async function GET(request: NextRequest) {
  const reqLocale = resolveApiLocale(request);
  const copy = getCommercialApiCopy(reqLocale);
  try {
    const currencies = await prisma.currencyConfig.findMany({
      where: { isActive: true },
      orderBy: [{ isBaseCurrency: "desc" }, { code: "asc" }],
      select: {
        code: true,
        nameAr: true,
        symbol: true,
        exchangeRateToUSD: true,
        isBaseCurrency: true,
        autoDetectCountries: true,
      },
    });

    const detectedCurrency = await detectVisitorCurrency(request.headers);

    return NextResponse.json({
      success: true,
      baseCurrency: "USD",
      detectedCurrency,
      currencies: currencies.map((c) => ({
        ...c,
        symbol: reqLocale !== "ar" && c.code.toUpperCase() === "SAR" ? "SAR" : c.symbol,
      })),
    });
  } catch (error) {
    return safeApiErrorResponse(error, copy.currenciesFetchErr, 500, "Currencies GET error");
  }
}
