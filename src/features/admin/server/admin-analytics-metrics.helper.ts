import { prisma } from "@/shared/db";
import { BASELINE_RATES_TO_USD, convertMoney, roundMoney } from "@/shared/lib/money";
import { getActiveSubscriptionWhere } from "@/features/subscriptions/server";
import type { AdminTransaction, GatewayId } from "../types/admin.types";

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

export function toCurrency(
  amount: number,
  currency: string | null | undefined,
  rates: Record<string, number>,
  targetCurrency = "SAR"
): number {
  return convertMoney({
    amount,
    fromCurrency: currency,
    toCurrency: targetCurrency,
    rates,
    fallbackRates: BASELINE_RATES_TO_USD,
  });
}

export function toSar(amount: number, currency: string | null | undefined, rates: Record<string, number>): number {
  return toCurrency(amount, currency, rates, "SAR");
}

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

export type RawInvoice = {
  id: string;
  invoiceNumber: string;
  amountTotal: number;
  currency: string;
  gatewayCode: string;
  planId?: string | null;
  billingCycle?: string | null;
  status: string;
  createdAt: Date | string;
  user?: {
    username?: string | null;
    email?: string | null;
    profile?: { displayName?: string | null } | null;
  } | null;
};

function resolveTransactionPlan(inv: RawInvoice): AdminTransaction["plan"] {
  const cycle = String(inv.billingCycle || "").toUpperCase();
  if (cycle === "LIFETIME") return "PRO_LIFETIME";
  if (cycle === "YEARLY") return "PRO_YEARLY";
  if (cycle === "MONTHLY") return "PRO_MONTHLY";
  if (inv.planId) return inv.planId;
  return "STORE_COMMISSION";
}

function resolveTransactionStatus(status: string): AdminTransaction["status"] {
  const upper = String(status || "").toUpperCase();
  if (upper === "PAID") return "COMPLETED";
  if (upper === "REFUNDED") return "REFUNDED";
  if (upper === "FAILED") return "FAILED";
  return "PENDING";
}

export function mapInvoiceToTransaction(inv: RawInvoice): AdminTransaction {
  return {
    id: inv.id,
    transactionNumber: inv.invoiceNumber,
    customerName: inv.user?.profile?.displayName || inv.user?.username || "Unknown",
    customerEmail: inv.user?.email || "",
    amount: Number(inv.amountTotal ?? 0),
    currency: inv.currency,
    gateway: inv.gatewayCode as GatewayId,
    plan: resolveTransactionPlan(inv),
    status: resolveTransactionStatus(inv.status),
    createdAt: inv.createdAt instanceof Date ? inv.createdAt.toISOString() : String(inv.createdAt),
  };
}

export type MrrRow = {
  currency?: string | null;
  billingCycle?: string | null;
  amountPaid?: number | null;
  _sum?: { amountTotal?: number | null; amountPaid?: number | null };
};

export function sumRecurringMrrRows(
  rows: MrrRow[],
  rateMap: Record<string, number>,
  targetCurrency = "USD"
): number {
  let total = 0;
  for (const r of rows) {
    const cycle = String(r.billingCycle || "").toUpperCase();
    if (cycle === "LIFETIME") continue;
    const rawAmount = Number(r._sum?.amountPaid ?? r._sum?.amountTotal ?? r.amountPaid ?? 0);
    const converted = toCurrency(rawAmount, r.currency, rateMap, targetCurrency);
    total += cycle === "YEARLY" ? converted / 12 : converted;
  }
  return roundMoney(total, targetCurrency);
}

export async function fetchActiveSubscriptionMrrRows(
  now: Date,
  includeSandbox = false,
  includeSeeded = false
): Promise<MrrRow[]> {
  const activeWhere = {
    ...getActiveSubscriptionWhere(now),
    ...(includeSandbox ? {} : { isSandbox: false }),
    user: { isDeleted: false, ...(includeSeeded ? {} : { isSeeded: false }) },
    billingCycle: { not: "LIFETIME" },
    amountPaid: { gt: 0 },
    plan: { slug: { not: "free" } },
  };
  if (typeof prisma.userSubscription?.groupBy === "function") {
    const rows = await prisma.userSubscription.groupBy({
      by: ["currency", "billingCycle"],
      where: activeWhere,
      _sum: { amountPaid: true },
    });
    return (rows ?? []) as MrrRow[];
  }
  if (typeof prisma.userSubscription?.findMany === "function") {
    const rows = await prisma.userSubscription.findMany({
      where: activeWhere,
      select: { currency: true, billingCycle: true, amountPaid: true },
    });
    return (rows ?? []) as MrrRow[];
  }
  return [];
}

export type DayRevenueRow =
  | { day: string; currency: string; total: number }
  | { createdAt: Date | string; currency?: string | null; _sum?: { amountTotal?: number | null } };

export type DayUserRow =
  | { day: string; count: number }
  | { createdAt: Date | string; _count?: { _all?: number | null } };

export async function fetchDailyRevenueRows(
  sinceDate: Date,
  hasQueryRaw: boolean,
  includeSandbox = false
): Promise<DayRevenueRow[]> {
  if (hasQueryRaw) {
    return includeSandbox
      ? prisma.$queryRaw<Array<{ day: string; currency: string; total: number }>>`
          SELECT TO_CHAR("createdAt", 'YYYY-MM-DD') AS day, "currency", COALESCE(SUM("amountTotal"), 0)::float AS total
          FROM "FinancialInvoice" WHERE "status" = 'PAID' AND "createdAt" >= ${sinceDate}
          GROUP BY TO_CHAR("createdAt", 'YYYY-MM-DD'), "currency"`
      : prisma.$queryRaw<Array<{ day: string; currency: string; total: number }>>`
          SELECT TO_CHAR("createdAt", 'YYYY-MM-DD') AS day, "currency", COALESCE(SUM("amountTotal"), 0)::float AS total
          FROM "FinancialInvoice" WHERE "status" = 'PAID' AND "isSandbox" = false AND "createdAt" >= ${sinceDate}
          GROUP BY TO_CHAR("createdAt", 'YYYY-MM-DD'), "currency"`;
  }
  if (!prisma.financialInvoice?.groupBy) return [];
  const rows = await prisma.financialInvoice.groupBy({
    by: ["createdAt", "currency"],
    where: { status: "PAID", ...(includeSandbox ? {} : { isSandbox: false }), createdAt: { gte: sinceDate } },
    _sum: { amountTotal: true },
  });
  return rows as DayRevenueRow[];
}

export async function fetchDailyUserRows(
  sinceDate: Date,
  hasQueryRaw: boolean,
  includeSeeded = false
): Promise<DayUserRow[]> {
  if (hasQueryRaw) {
    return includeSeeded
      ? prisma.$queryRaw<Array<{ day: string; count: number }>>`
          SELECT TO_CHAR("createdAt", 'YYYY-MM-DD') AS day, COUNT(*)::int AS count
          FROM "User" WHERE "isDeleted" = false AND "createdAt" >= ${sinceDate}
          GROUP BY TO_CHAR("createdAt", 'YYYY-MM-DD')`
      : prisma.$queryRaw<Array<{ day: string; count: number }>>`
          SELECT TO_CHAR("createdAt", 'YYYY-MM-DD') AS day, COUNT(*)::int AS count
          FROM "User" WHERE "isDeleted" = false AND "isSeeded" = false AND "createdAt" >= ${sinceDate}
          GROUP BY TO_CHAR("createdAt", 'YYYY-MM-DD')`;
  }
  if (!prisma.user?.groupBy) return [];
  const rows = await prisma.user.groupBy({
    by: ["createdAt"],
    where: { isDeleted: false, ...(includeSeeded ? {} : { isSeeded: false }), createdAt: { gte: sinceDate } },
    _count: { _all: true },
  });
  return rows as DayUserRow[];
}
