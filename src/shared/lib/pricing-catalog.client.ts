import { fetchJson } from "./api-client";
import type { CurrencyExponent } from "./currency-units";
import {
  DEFAULT_CHECKOUT_CURRENCIES,
  type CurrencyOption,
  type LiveSubscriptionPlan,
  type PublicGatewayOption,
} from "./pricing-calculator.types";

/** Fetches live subscription plans and currency configurations for checkout UIs. */
export async function fetchLiveCheckoutCatalog(): Promise<{
  plans?: LiveSubscriptionPlan[];
  currencies?: CurrencyOption[];
  gateways?: PublicGatewayOption[];
  detectedCurrency?: string;
  baseCurrency?: string;
  vatRate?: number;
}> {
  if (typeof fetch !== "function") return {};
  const [plansRes, currRes] = await Promise.all([
    fetchJson<{
      success?: boolean;
      plans?: LiveSubscriptionPlan[];
      gateways?: PublicGatewayOption[];
      vatRate?: number;
      baseCurrency?: string;
      currency?: { code?: string };
    }>("/api/subscriptions/plans"),
    fetchJson<{
      success?: boolean;
      currencies?: Array<{
        code: string;
        symbol: string;
        symbolEn?: string;
        decimals?: CurrencyExponent;
        exchangeRateToUSD: number;
        isBaseCurrency?: boolean;
        flag?: string;
      }>;
      detectedCurrency?: string;
      baseCurrency?: string;
    }>("/api/currencies"),
  ]);

  const plansJson = plansRes.ok ? plansRes.data : null;
  const plans = plansJson?.success && Array.isArray(plansJson.plans) ? plansJson.plans : undefined;
  const gateways = plansJson?.success && Array.isArray(plansJson.gateways) ? plansJson.gateways : undefined;
  const currJson = currRes.ok ? currRes.data : null;
  const vatRate =
    typeof plansJson?.vatRate === "number" && Number.isFinite(plansJson.vatRate)
      ? plansJson.vatRate
      : undefined;

  let currencies: CurrencyOption[] | undefined;
  if (currJson?.success && Array.isArray(currJson.currencies) && currJson.currencies.length > 0) {
    currencies = currJson.currencies.map((c) => {
      const fb = DEFAULT_CHECKOUT_CURRENCIES.find((f) => f.code === c.code);
      return {
        code: c.code,
        symbol: c.symbol || fb?.symbol || c.code,
        symbolEn: c.symbolEn || fb?.symbolEn || c.code,
        decimals: c.decimals ?? fb?.decimals,
        rate: Number(c.exchangeRateToUSD) > 0 ? Number(c.exchangeRateToUSD) : fb?.rate || 1,
        isBase: Boolean(c.isBaseCurrency),
        flag: c.flag || fb?.flag || "💱",
      };
    });
  }

  const baseCurrency =
    currJson?.baseCurrency ||
    plansJson?.baseCurrency ||
    currencies?.find((c) => c.isBase)?.code;

  return {
    plans,
    currencies,
    gateways,
    detectedCurrency: currJson?.detectedCurrency || plansJson?.currency?.code || baseCurrency,
    baseCurrency,
    vatRate,
  };
}
