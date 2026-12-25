import { roundMoney } from "@/shared/lib/money";

export const safeCall = <T>(fn: (() => Promise<T>) | undefined, fallback: T): Promise<T> =>
  typeof fn === "function" ? Promise.resolve().then(fn).catch(() => fallback) : Promise.resolve(fallback);

export const round2 = (n: number, currency = "SAR") => roundMoney(n, currency);

export const toIsoDay = (value: Date | string | null | undefined): string => {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
};

export const addDays = (base: Date, delta: number): Date => {
  const next = new Date(base);
  next.setUTCDate(next.getUTCDate() + delta);
  return next;
};

export function sumByDay<T>(
  rows: T[],
  getDate: (r: T) => Date | string | null | undefined,
  getVal: (r: T) => number,
  currency = "USD"
) {
  const map = new Map<string, number>();
  for (const row of rows) {
    const key = toIsoDay(getDate(row));
    if (key) map.set(key, round2((map.get(key) ?? 0) + getVal(row), currency));
  }
  return map;
}

export { toCurrency, toSar } from "./admin-analytics-currency.helper";
export { mapInvoiceToTransaction, type RawInvoice } from "./admin-analytics-invoice.mapper";
export {
  fetchActiveSubscriptionMrrRows,
  fetchDailyRevenueRows,
  fetchDailyUserRows,
  sumRecurringMrrRows,
  type DayRevenueRow,
  type DayUserRow,
  type MrrRow,
} from "./admin-analytics-queries.helper";
