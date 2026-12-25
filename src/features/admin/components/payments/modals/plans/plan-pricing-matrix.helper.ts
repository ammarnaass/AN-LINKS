import type { AdminPlanPriceItem } from "../../../../types/admin.types";

export interface CurrencyPriceRowState {
  monthly: number;
  yearly: number;
  overrideEnabled: boolean;
}

export type PricesMatrixState = Record<string, CurrencyPriceRowState>;

export const DEFAULT_PLAN_PRICES: PricesMatrixState = {
  USD: { monthly: 0, yearly: 0, overrideEnabled: true },
};

export const FALLBACK_CURRENCY_LIST: Array<{
  code: string;
  decimals: number;
  exchangeRateToUSD: number;
  symbol: string;
}> = [
  { code: "USD", decimals: 2, exchangeRateToUSD: 1, symbol: "$" },
  { code: "SAR", decimals: 2, exchangeRateToUSD: 3.7508, symbol: "ر.س" },
  { code: "AED", decimals: 2, exchangeRateToUSD: 3.6725, symbol: "د.إ" },
  { code: "KWD", decimals: 3, exchangeRateToUSD: 0.3075, symbol: "د.ك" },
  { code: "EGP", decimals: 2, exchangeRateToUSD: 50.25, symbol: "ج.م" },
  { code: "EUR", decimals: 2, exchangeRateToUSD: 0.955, symbol: "€" },
];

export function extractPlanPrices(prices?: AdminPlanPriceItem[]): PricesMatrixState {
  const initial: PricesMatrixState = {
    USD: { monthly: 0, yearly: 0, overrideEnabled: true },
  };
  prices?.forEach((p) => {
    if (p.isActive === false) return;
    const curr = p.currency.toUpperCase();
    if (!initial[curr]) {
      initial[curr] = { monthly: 0, yearly: 0, overrideEnabled: true };
    }
    if (p.billingCycle === "MONTHLY") initial[curr].monthly = p.amount;
    else if (p.billingCycle === "YEARLY") initial[curr].yearly = p.amount;
  });
  return initial;
}

export function formatPricesState(
  pricesState: PricesMatrixState,
  isFreePlan = false
): AdminPlanPriceItem[] {
  const items: AdminPlanPriceItem[] = [];
  for (const [currency, row] of Object.entries(pricesState)) {
    const isAnchor = currency === "USD";
    if (!isAnchor && !row.overrideEnabled) continue;
    const monthly = Number(row.monthly) || 0;
    const yearly = Number(row.yearly) || 0;
    if (!isFreePlan && !isAnchor && monthly <= 0 && yearly <= 0) continue;

    if (isAnchor || isFreePlan || monthly > 0) {
      items.push({ currency, billingCycle: "MONTHLY", amount: isFreePlan ? 0 : monthly, isActive: true });
    }
    if (isAnchor || isFreePlan || yearly > 0) {
      items.push({ currency, billingCycle: "YEARLY", amount: isFreePlan ? 0 : yearly, isActive: true });
    }
  }
  return items;
}
