import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import {
  getActiveCurrencyCatalog,
  toPublicCurrencyDTO,
} from "@/shared/server/currency-catalog.server";
import {
  CURRENCY_COOKIE_NAME,
  resolveEffectiveCurrencyAsync,
} from "@/shared/server/currency-preference.server";
import { resolveCurrencySymbol } from "@/shared/lib/money";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";

export async function GET(request: NextRequest) {
  const reqLocale = resolveApiLocale(request);
  try {
    const cookieCurrency = request.cookies.get(CURRENCY_COOKIE_NAME)?.value || null;
    const session = await getServerSession(authOptions).catch(() => null);
    const catalog = await getActiveCurrencyCatalog({ throwOnError: true });
    const resolution = await resolveEffectiveCurrencyAsync({
      catalog,
      userId: session?.user?.id,
      cookieCurrency,
      headers: request.headers,
    });

    return NextResponse.json({
      success: true,
      baseCurrency: catalog.baseCurrency,
      detectedCurrency: resolution.effectiveCurrency,
      effectiveCurrency: resolution.effectiveCurrency,
      suggestedCurrency: resolution.suggestedCurrency,
      currencies: catalog.currencies.map((spec) => ({
        ...toPublicCurrencyDTO(spec),
        exchangeRateToUSD: spec.exchangeRateToUSD,
        symbol: resolveCurrencySymbol(spec, reqLocale),
        symbolAr: spec.symbol,
      })),
    });
  } catch (error) {
    console.error("Failed to fetch currencies:", error);
    const errMsg = reqLocale === "ar" ? "تعذر تحميل العملات" : reqLocale === "fr" ? "Impossible de charger les devises" : "Failed to fetch currencies";
    return NextResponse.json({ success: false, error: errMsg }, { status: 500 });
  }
}
