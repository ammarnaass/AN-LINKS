import { NextRequest, NextResponse } from "next/server";
import { detectVisitorCurrency } from "@/features/subscriptions/server";
import {
  getActiveCurrencyCatalog,
  toPublicCurrencyDTO,
} from "@/shared/server/currency-catalog.server";
import { resolveCurrencySymbol } from "@/shared/lib/money";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";

export async function GET(request: NextRequest) {
  const reqLocale = resolveApiLocale(request);
  try {
    const [detectedCurrency, catalog] = await Promise.all([
      detectVisitorCurrency(request.headers),
      getActiveCurrencyCatalog({ throwOnError: true }),
    ]);

    return NextResponse.json({
      success: true,
      baseCurrency: catalog.baseCurrency,
      detectedCurrency,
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
