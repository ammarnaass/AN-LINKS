import { fetchJson } from "./api-client";
import { CurrencyExponent } from "./currency-units";
import { convertMoney, roundMoney } from "./money";

export type BillingCycle = "MONTHLY" | "YEARLY" | "LIFETIME";

export interface PlanPriceEntry {
  currency: string;
  billingCycle: string;
  amount: number;
  originalAmount?: number | null;
  isActive?: boolean | null;
}

export interface LiveSubscriptionPlan {
  id?: string;
  slug: string;
  nameAr?: string;
  nameEn?: string | null;
  prices?: PlanPriceEntry[];
}

export interface CurrencyOption {
  code: string;
  symbol: string;
  symbolEn?: string;
  decimals?: CurrencyExponent;
  rate: number;
  isBase?: boolean;
  flag?: string;
}

export interface AppliedCoupon {
  code: string;
  discountType: string;
  discountValue: number;
}

export interface PricingBreakdown {
  subtotal: number;
  discountAmount: number;
  discountedSubtotal: number;
  vatRate: number;
  vatAmount: number;
  totalWithVat: number;
}

export const SUBSCRIPTION_VAT_RATE = 0.15;

export const DEFAULT_CHECKOUT_CURRENCIES: CurrencyOption[] = [
  { code: "SAR", symbol: "ر.س", symbolEn: "SAR", decimals: 2, rate: 3.7508, isBase: true, flag: "🇸🇦" },
  { code: "AED", symbol: "د.إ", symbolEn: "AED", decimals: 2, rate: 3.6725, flag: "🇦🇪" },
  { code: "USD", symbol: "$", symbolEn: "USD", decimals: 2, rate: 1.0, flag: "🇺🇸" },
  { code: "KWD", symbol: "د.ك", symbolEn: "KWD", decimals: 3, rate: 0.3075, flag: "🇰🇼" },
  { code: "EGP", symbol: "ج.م", symbolEn: "EGP", decimals: 2, rate: 50.25, flag: "🇪🇬" },
  { code: "EUR", symbol: "€", symbolEn: "EUR", decimals: 2, rate: 0.955, flag: "🇪🇺" },
];

const FALLBACK_MONTHLY_USD: Record<string, number> = { free: 0, creator: 8, pro: 14, agency: 39 };

export function roundCurrency(value: number, currencyCode = "SAR", decimalsOverride?: number | null): number {
  return roundMoney(value, currencyCode, decimalsOverride);
}

/** Resolves a plan subtotal from PlanPrice[] matching backend resolveSubscriptionSubtotal. */
export function resolvePlanPriceAmount(opts: {
  planSlug: string;
  prices?: PlanPriceEntry[];
  cycle: BillingCycle;
  targetCurrency: string;
  currencies: CurrencyOption[];
}): number {
  const target = opts.targetCurrency.trim().toUpperCase();
  const cycleUpper = opts.cycle.toUpperCase();
  const activePrices = (opts.prices || []).filter((p) => p.isActive !== false);
  const targetOpt = opts.currencies.find((c) => c.code.toUpperCase() === target);

  const exact = activePrices.find(
    (p) => p.currency.toUpperCase() === target && p.billingCycle.toUpperCase() === cycleUpper
  );
  if (exact) return roundMoney(exact.amount, target, targetOpt?.decimals);

  const rateMap: Record<string, number> = { USD: 1 };
  for (const c of opts.currencies) {
    if (c.rate > 0) rateMap[c.code.toUpperCase()] = c.rate;
  }

  const fallbackEntry =
    activePrices.find((p) => p.currency.toUpperCase() === "USD" && p.billingCycle.toUpperCase() === cycleUpper) ||
    activePrices.find((p) => p.billingCycle.toUpperCase() === cycleUpper);

  if (fallbackEntry) {
    const srcCurr = fallbackEntry.currency.toUpperCase();
    return convertMoney({
      amount: fallbackEntry.amount,
      fromCurrency: srcCurr,
      toCurrency: target,
      rates: rateMap,
    });
  }

  const baseUsd = FALLBACK_MONTHLY_USD[opts.planSlug.toLowerCase()] ?? 14;
  const mult = cycleUpper === "YEARLY" ? 10 : 1;
  return convertMoney({
    amount: baseUsd * mult,
    fromCurrency: "USD",
    toCurrency: target,
    rates: rateMap,
  });
}

/** Computes post-discount subtotal, 15% VAT, and final total matching backend checkout. */
export function computeSubscriptionPricingBreakdown(opts: {
  subtotal: number;
  coupon?: AppliedCoupon | null;
  vatRate?: number;
  currency?: string;
}): PricingBreakdown {
  const curr = opts.currency || "SAR";
  const subtotal = roundMoney(Math.max(0, opts.subtotal), curr);
  let discountAmount = 0;
  if (opts.coupon && opts.coupon.discountValue > 0) {
    discountAmount =
      opts.coupon.discountType === "PERCENTAGE"
        ? roundMoney((subtotal * opts.coupon.discountValue) / 100, curr)
        : roundMoney(Math.min(opts.coupon.discountValue, subtotal), curr);
  }
  const discountedSubtotal = roundMoney(Math.max(0, subtotal - discountAmount), curr);
  const vatRate = opts.vatRate ?? SUBSCRIPTION_VAT_RATE;
  const vatAmount = roundMoney(discountedSubtotal * vatRate, curr);
  const totalWithVat = roundMoney(discountedSubtotal + vatAmount, curr);
  return { subtotal, discountAmount, discountedSubtotal, vatRate, vatAmount, totalWithVat };
}

/** Fetches live subscription plans and currency configurations for checkout UIs. */
export async function fetchLiveCheckoutCatalog(): Promise<{
  plans?: LiveSubscriptionPlan[];
  currencies?: CurrencyOption[];
  detectedCurrency?: string;
  vatRate?: number;
}> {
  if (typeof fetch !== "function") return {};
  const [plansRes, currRes] = await Promise.all([
    fetchJson<{ success?: boolean; plans?: LiveSubscriptionPlan[]; vatRate?: number }>(
      "/api/subscriptions/plans"
    ),
    fetchJson<{
      success?: boolean;
      currencies?: Array<{ code: string; symbol: string; exchangeRateToUSD: number }>;
      detectedCurrency?: string;
    }>("/api/currencies"),
  ]);
  const plansJson = plansRes.ok ? plansRes.data : null;
  const currJson = currRes.ok ? currRes.data : null;
  const plans = plansJson?.success && Array.isArray(plansJson.plans) ? plansJson.plans : undefined;
  const vatRate =
    typeof plansJson?.vatRate === "number" && Number.isFinite(plansJson.vatRate)
      ? plansJson.vatRate
      : undefined;
  let currencies: CurrencyOption[] | undefined;
  if (currJson?.success && Array.isArray(currJson.currencies) && currJson.currencies.length > 0) {
    currencies = currJson.currencies.map((c: { code: string; symbol: string; exchangeRateToUSD: number }) => {
      const fb = DEFAULT_CHECKOUT_CURRENCIES.find((f) => f.code === c.code);
      return {
        code: c.code,
        symbol: c.symbol || fb?.symbol || c.code,
        rate: Number(c.exchangeRateToUSD) > 0 ? Number(c.exchangeRateToUSD) : fb?.rate || 1,
        flag: fb?.flag || "💱",
      };
    });
  }
  return { plans, currencies, detectedCurrency: currJson?.detectedCurrency, vatRate };
}
