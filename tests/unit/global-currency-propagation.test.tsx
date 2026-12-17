import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";
import { I18nProvider } from "@/shared/i18n";
import { toPublicCurrencyDTO } from "@/shared/server/currency-catalog.server";
import { resolveCurrencySpec, type PublicCurrencyDTO } from "@/shared/lib/money";
import type { CurrencyCatalog } from "@/shared/server/currency-catalog.server";
import {
  CURRENCY_COOKIE_NAME,
  getAuthenticCountryFromHeaders,
  resolveEffectiveRequestCurrency,
} from "@/shared/server/currency-preference.server";
import { UserCurrencyProvider } from "@/shared/currency/UserCurrencyProvider";
import { CurrencySwitcher } from "@/shared/ui/CurrencySwitcher";
import { resolvePricingCardDisplay } from "@/features/landing/utils/pricing-card.utils";
import { PRICING_PLANS } from "@/shared/constants/pricing-plans";
import { CrmSummaryGrid } from "@/features/crm/components/CrmSummaryGrid";
import { PlanPricingCard } from "@/features/admin/components/payments/tabs/plans/PlanPricingCard";
import { GatewayCard } from "@/features/admin/components/payments/tabs/gateways/GatewayCard";

const mocks = vi.hoisted(() => ({
  getActiveCurrencyCatalog: vi.fn(),
  getServerSession: vi.fn(),
  userUpdate: vi.fn(),
}));

vi.mock("next-auth", () => ({
  getServerSession: mocks.getServerSession,
}));

vi.mock("@/features/auth/server", () => ({
  authOptions: {},
}));

vi.mock("@/shared/server/currency-catalog.server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/server/currency-catalog.server")>();
  return {
    ...actual,
    getActiveCurrencyCatalog: mocks.getActiveCurrencyCatalog,
  };
});

vi.mock("@/shared/db", () => ({
  prisma: {
    user: { update: mocks.userUpdate },
  },
}));

vi.mock("@/shared/lib/request-security", () => ({
  enforceSameOrigin: () => null,
}));

vi.mock("@/shared/lib/rate-limiter", () => ({
  enforceRateLimitAsync: async () => null,
}));

import * as selectCurrencyRoute from "@/app/api/currencies/select/route";

function buildTestCatalog(baseCurrency = "USD"): CurrencyCatalog {
  const usd = {
    ...resolveCurrencySpec("USD"),
    isBaseCurrency: baseCurrency === "USD",
    autoDetectCountries: ["US", "GB"],
  };
  const sar = {
    ...resolveCurrencySpec("SAR"),
    isBaseCurrency: baseCurrency === "SAR",
    autoDetectCountries: ["SA"],
  };
  const eur = {
    ...resolveCurrencySpec("EUR"),
    isBaseCurrency: baseCurrency === "EUR",
    autoDetectCountries: ["FR", "DE"],
  };
  return {
    baseCurrency,
    baseSpec: baseCurrency === "SAR" ? sar : usd,
    currencies: baseCurrency === "SAR" ? [sar, usd, eur] : [usd, sar, eur],
    rateMap: { USD: usd, SAR: sar, EUR: eur },
    numericRateMap: {
      USD: usd.exchangeRateToUSD,
      SAR: sar.exchangeRateToUSD,
      EUR: eur.exchangeRateToUSD,
    },
  };
}

describe("Global Currency Propagation & User Switcher", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getServerSession.mockResolvedValue(null);
    mocks.userUpdate.mockResolvedValue({});
  });

  it("extracts authentic CDN geo country headers without fabricating SA fallback", () => {
    expect(getAuthenticCountryFromHeaders(new Headers())).toBeNull();
    expect(getAuthenticCountryFromHeaders(new Headers({ "x-vercel-ip-country": "XX" }))).toBeNull();
    expect(getAuthenticCountryFromHeaders(new Headers({ "cf-ipcountry": "us" }))).toBe("US");
    expect(getAuthenticCountryFromHeaders(new Headers({ "x-vercel-ip-country": "sa" }))).toBe("SA");
  });

  it("enforces strict precedence: User Pref > Cookie > Geo (only if autoDetect enabled) > Official Base", () => {
    const catalog = buildTestCatalog("USD");
    const saHeaders = new Headers({ "x-vercel-ip-country": "SA" });

    // Default autoDetectVisitorCurrency = false keeps official base currency USD even with SA IP
    expect(
      resolveEffectiveRequestCurrency({
        catalog,
        headers: saHeaders,
        autoDetectVisitorCurrency: false,
      })
    ).toEqual({
      effectiveCurrency: "USD",
      baseCurrency: "USD",
      suggestedCurrency: "SAR",
      source: "base",
    });

    // When autoDetectVisitorCurrency = true and no cookie/user pref, geo-detect activates
    expect(
      resolveEffectiveRequestCurrency({
        catalog,
        headers: saHeaders,
        autoDetectVisitorCurrency: true,
      }).effectiveCurrency
    ).toBe("SAR");

    // Cookie overrides geo
    expect(
      resolveEffectiveRequestCurrency({
        catalog,
        cookieCurrency: "EUR",
        headers: saHeaders,
        autoDetectVisitorCurrency: true,
      })
    ).toMatchObject({ effectiveCurrency: "EUR", source: "cookie" });

    // User preference overrides cookie and geo
    expect(
      resolveEffectiveRequestCurrency({
        catalog,
        userPreferredCurrency: "USD",
        cookieCurrency: "EUR",
        headers: saHeaders,
        autoDetectVisitorCurrency: true,
      })
    ).toMatchObject({ effectiveCurrency: "USD", source: "user" });
  });

  it("persists active currency in anlinks_currency cookie + DB via POST /api/currencies/select and rejects inactive codes", async () => {
    mocks.getActiveCurrencyCatalog.mockResolvedValue(buildTestCatalog("USD"));
    mocks.getServerSession.mockResolvedValue({ user: { id: "user_123" } });

    const invalidReq = new NextRequest("http://localhost:3000/api/currencies/select", {
      method: "POST",
      body: JSON.stringify({ currency: "ZZZ" }),
    });
    const invalidRes = await selectCurrencyRoute.POST(invalidReq);
    expect(invalidRes.status).toBe(400);

    const validReq = new NextRequest("http://localhost:3000/api/currencies/select", {
      method: "POST",
      body: JSON.stringify({ currency: "eur" }),
    });
    const validRes = await selectCurrencyRoute.POST(validReq);
    expect(validRes.status).toBe(200);
    const json = await validRes.json();
    expect(json.currency).toBe("EUR");
    expect(validRes.cookies.get(CURRENCY_COOKIE_NAME)?.value).toBe("EUR");
    expect(mocks.userUpdate).toHaveBeenCalledWith({
      where: { id: "user_123" },
      data: { preferredCurrency: "EUR" },
    });
  });

  it("renders CurrencySwitcher, PricingCard, CrmSummaryGrid, PlanPricingCard, and GatewayCard using USD base without SAR overrides", () => {
    const initialCurrencies: PublicCurrencyDTO[] = [
      toPublicCurrencyDTO({ ...resolveCurrencySpec("USD"), isBaseCurrency: true }),
      toPublicCurrencyDTO({ ...resolveCurrencySpec("SAR"), isBaseCurrency: false }),
    ];
    const proPlan = PRICING_PLANS.find((p) => p.id === "pro")!;

    const cardDisplay = resolvePricingCardDisplay({
      plan: proPlan,
      isYearly: false,
      locale: "ar",
      currencyCode: "USD",
      currencySymbol: "$",
    });
    expect(cardDisplay.effectiveSymbol).toBe("$");
    expect(cardDisplay.price).toBe(14);

    const html = renderToStaticMarkup(
      <I18nProvider initialLocale="ar">
        <UserCurrencyProvider
          initialCurrencyCode="USD"
          initialBaseCurrency="USD"
          initialCurrencies={initialCurrencies}
        >
          <CurrencySwitcher />
          <CrmSummaryGrid
            summary={{ totalCustomers: 5, vipCount: 1, totalLtv: 250, repeatBuyers: 2, baseCurrency: "USD" }}
          />
          <GatewayCard
            gateway={{
              id: "gw_stripe",
              code: "stripe",
              nameAr: "Stripe",
              nameEn: "Stripe",
              category: "INTERNATIONAL",
              isEnabled: true,
              isTestMode: false,
              feePercentage: 2.9,
              feeFixed: 0.3,
              feeFixedCurrency: "USD",
              supportedCurrencies: ["USD", "EUR"],
              publishableKey: "pk_test_123",
              hasSecretKey: true,
              hasWebhookSecret: true,
              sortOrder: 1,
              updatedAt: new Date().toISOString(),
            }}
            isToggling={false}
            onOpenConfig={vi.fn()}
            onToggle={vi.fn()}
          />
          <PlanPricingCard
            plan={{
              id: "p_pro",
              slug: "pro",
              nameAr: "الاحترافية",
              nameEn: "Pro",
              descriptionAr: "",
              badgeAr: "",
              isActive: true,
              sortOrder: 2,
              prices: [
                { id: "pr1", currency: "USD", billingCycle: "MONTHLY", amount: 14, isActive: true },
                { id: "pr2", currency: "SAR", billingCycle: "MONTHLY", amount: 49, isActive: true },
              ],
              quotas: {
                maxLinks: 50,
                allowCustomDomain: true,
                allowRemoveBranding: true,
                allowAdvancedThemes: true,
                allowDetailedAnalytics: true,
                allowPrioritySupport: false,
                customCssAllowed: false,
                storeCommissionRate: 5,
              },
            }}
            cycle="MONTHLY"
            isDeleting={false}
            onEdit={vi.fn()}
            onDelete={vi.fn()}
          />
        </UserCurrencyProvider>
      </I18nProvider>
    );

    expect(html).toContain("USD");
    expect(html).toContain("0.3 USD");
    expect(html).not.toContain("250.00 ر.س");
    expect(html).not.toContain("49 ر.س");
  });
});
