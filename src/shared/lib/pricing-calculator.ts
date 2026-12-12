import { fetchJson } from "./api-client";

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
  rate: number;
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
  { code: "SAR", symbol: "ر.س", rate: 3.7508, flag: "🇸🇦" },
  { code: "AED", symbol: "د.إ", rate: 3.6725, flag: "🇦🇪" },
  { code: "USD", symbol: "$", rate: 1.0, flag: "🇺🇸" },
  { code: "KWD", symbol: "د.ك", rate: 0.3075, flag: "🇰🇼" },
  { code: "EGP", symbol: "ج.م", rate: 50.25, flag: "🇪🇬" },
  { code: "EUR", symbol: "€", rate: 0.955, flag: "🇪🇺" },
];

const FALLBACK_MONTHLY_USD: Record<string, number> = { free: 0, creator: 8, pro: 14, agency: 39 };

export function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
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

  const exact = activePrices.find(
    (p) => p.currency.toUpperCase() === target && p.billingCycle.toUpperCase() === cycleUpper
  );
  if (exact) return roundCurrency(exact.amount);

  const targetRate =
    target === "USD" ? 1 : opts.currencies.find((c) => c.code.toUpperCase() === target)?.rate ?? 1;

  const fallbackEntry =
    activePrices.find((p) => p.currency.toUpperCase() === "USD" && p.billingCycle.toUpperCase() === cycleUpper) ||
    activePrices.find((p) => p.billingCycle.toUpperCase() === cycleUpper);

  if (fallbackEntry) {
    const srcCurr = fallbackEntry.currency.toUpperCase();
    const srcRate =
      srcCurr === "USD" ? 1 : opts.currencies.find((c) => c.code.toUpperCase() === srcCurr)?.rate ?? 3.7508;
    const usdVal = srcCurr === "USD" ? fallbackEntry.amount : fallbackEntry.amount / srcRate;
    return roundCurrency(usdVal * targetRate);
  }

  const baseUsd = FALLBACK_MONTHLY_USD[opts.planSlug.toLowerCase()] ?? 14;
  const mult = cycleUpper === "YEARLY" ? 10 : 1;
  return roundCurrency(baseUsd * mult * targetRate);
}

/** Computes post-discount subtotal, 15% VAT, and final total matching backend checkout. */
export function computeSubscriptionPricingBreakdown(opts: {
  subtotal: number;
  coupon?: AppliedCoupon | null;
  vatRate?: number;
}): PricingBreakdown {
  const subtotal = roundCurrency(Math.max(0, opts.subtotal));
  let discountAmount = 0;
  if (opts.coupon && opts.coupon.discountValue > 0) {
    discountAmount =
      opts.coupon.discountType === "PERCENTAGE"
        ? roundCurrency((subtotal * opts.coupon.discountValue) / 100)
        : roundCurrency(Math.min(opts.coupon.discountValue, subtotal));
  }
  const discountedSubtotal = roundCurrency(Math.max(0, subtotal - discountAmount));
  const vatRate = opts.vatRate ?? SUBSCRIPTION_VAT_RATE;
  const vatAmount = roundCurrency(discountedSubtotal * vatRate);
  const totalWithVat = roundCurrency(discountedSubtotal + vatAmount);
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
