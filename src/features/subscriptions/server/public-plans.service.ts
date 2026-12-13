import { prisma } from "@/shared/db";

/** Fetch active currency configs ordered base-first for public storefront pricing. */
export async function listActivePublicCurrencies() {
  return prisma.currencyConfig.findMany({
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
}

/** Resolve visitor country currency alongside active subscription plans and quotas. */
export async function fetchActivePlansAndCurrenciesForCountry(country: string, reqLocale: string) {
  const activeCurrencies = await prisma.currencyConfig.findMany({ where: { isActive: true } });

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

  const plans = await prisma.subscriptionPlan.findMany({
    where: { isActive: true },
    include: { prices: true, quotas: true },
    orderBy: { sortOrder: "asc" },
  });

  return { currency, plans };
}

/** Look up promotion coupon record by normalized uppercase code. */
export async function findPromotionCouponByCode(code: string) {
  return prisma.promotionCoupon.findUnique({ where: { code } });
}
