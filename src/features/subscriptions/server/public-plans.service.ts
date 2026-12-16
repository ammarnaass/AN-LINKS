import { prisma } from "@/shared/db";
import {
  getActiveCurrencyCatalog,
  toPublicCurrencyDTO,
} from "@/shared/server/currency-catalog.server";
import { resolveCurrencySymbol } from "@/shared/lib/money";

/** Fetch active currency configs ordered base-first for public storefront pricing. */
export async function listActivePublicCurrencies() {
  const catalog = await getActiveCurrencyCatalog();
  return catalog.currencies;
}

/** Resolve visitor country currency alongside active subscription plans and quotas. */
export async function fetchActivePlansAndCurrenciesForCountry(country: string, reqLocale: string) {
  const catalog = await getActiveCurrencyCatalog({ throwOnError: true });
  const activeCurrencies = catalog.currencies;

  let selectedCurrency = activeCurrencies.find((curr) =>
    curr.autoDetectCountries?.some((c) => c.trim().toUpperCase() === country)
  );
  if (!selectedCurrency) {
    selectedCurrency = catalog.baseSpec;
  }

  const currency = {
    code: selectedCurrency.code,
    symbol: resolveCurrencySymbol(selectedCurrency, reqLocale),
    symbolEn: selectedCurrency.symbolEn || selectedCurrency.code,
    decimals: selectedCurrency.decimals,
    exchangeRateToUSD: selectedCurrency.exchangeRateToUSD,
    isBase: selectedCurrency.isBaseCurrency,
  };

  const plans = await prisma.subscriptionPlan.findMany({
    where: { isActive: true },
    include: { prices: true, quotas: true },
    orderBy: { sortOrder: "asc" },
  });

  return {
    baseCurrency: catalog.baseCurrency,
    currency,
    currencies: activeCurrencies.map(toPublicCurrencyDTO),
    plans,
  };
}

/** Look up promotion coupon record by normalized uppercase code. */
export async function findPromotionCouponByCode(code: string) {
  return prisma.promotionCoupon.findUnique({ where: { code } });
}
