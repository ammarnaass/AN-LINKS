import { prisma } from "@/shared/db";
import {
  getActiveCurrencyCatalog,
  toPublicCurrencyDTO,
} from "@/shared/server/currency-catalog.server";
import {
  CURRENCY_COOKIE_NAME,
  resolveEffectiveCurrencyAsync,
} from "@/shared/server/currency-preference.server";
import { resolveCurrencySymbol } from "@/shared/lib/money";

/** Fetch active currency configs ordered base-first for public storefront pricing. */
export async function listActivePublicCurrencies() {
  const catalog = await getActiveCurrencyCatalog();
  return catalog.currencies;
}

/** Resolve active display currency alongside active subscription plans and quotas. */
export async function fetchActivePlansAndCurrenciesForCountry(
  country: string | null,
  reqLocale: string,
  options?: { userId?: string | null; cookieCurrency?: string | null; headers?: Headers }
) {
  const catalog = await getActiveCurrencyCatalog({ throwOnError: true });
  const activeCurrencies = catalog.currencies;

  let cookieCurrency = options?.cookieCurrency ?? null;
  if (!cookieCurrency && options?.headers) {
    const rawCookie = options.headers.get("cookie") || "";
    const m = rawCookie.match(new RegExp(`(?:^|;\\s*)${CURRENCY_COOKIE_NAME}=([^;]+)`));
    if (m?.[1]) cookieCurrency = decodeURIComponent(m[1]);
  }

  const resolution = await resolveEffectiveCurrencyAsync({
    catalog,
    userId: options?.userId,
    cookieCurrency,
    headers: options?.headers,
    explicitCountry: country,
  });

  const selectedCurrency =
    activeCurrencies.find((curr) => curr.code === resolution.effectiveCurrency) ||
    catalog.baseSpec;

  const currency = {
    code: selectedCurrency.code,
    symbol: resolveCurrencySymbol(selectedCurrency, reqLocale),
    symbolEn: selectedCurrency.symbolEn || selectedCurrency.code,
    decimals: selectedCurrency.decimals,
    exchangeRateToUSD: selectedCurrency.exchangeRateToUSD,
    isBase: selectedCurrency.isBaseCurrency,
  };

  const [plans, gateways] = await Promise.all([
    prisma.subscriptionPlan.findMany({
      where: { isActive: true },
      include: { prices: true, quotas: true },
      orderBy: { sortOrder: "asc" },
    }),
    typeof prisma.paymentGateway?.findMany === "function"
      ? prisma.paymentGateway.findMany({
          where: { isEnabled: true },
          select: {
            code: true,
            nameAr: true,
            nameEn: true,
            category: true,
            isTestMode: true,
            supportedCurrencies: true,
          },
          orderBy: { sortOrder: "asc" },
        })
      : Promise.resolve([]),
  ]);

  return {
    baseCurrency: catalog.baseCurrency,
    suggestedCurrency: resolution.suggestedCurrency,
    currency,
    currencies: activeCurrencies.map(toPublicCurrencyDTO),
    plans,
    gateways,
  };
}

/** Look up promotion coupon record by normalized uppercase code. */
export async function findPromotionCouponByCode(code: string) {
  return prisma.promotionCoupon.findUnique({ where: { code } });
}
