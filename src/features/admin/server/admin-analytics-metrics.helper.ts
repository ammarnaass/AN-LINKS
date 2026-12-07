import { prisma } from "@/shared/db";
import { FALLBACK_RATES_TO_USD } from "@/features/subscriptions/services/live-exchange-rates.service";
import { getActiveSubscriptionWhere } from "@/features/subscriptions/server/active-subscription.helper";
import type { AdminTransaction, GatewayId } from "../types/admin.types";

export const safeCall = <T>(fn: (() => Promise<T>) | undefined, fallback: T): Promise<T> =>
  typeof fn === "function" ? Promise.resolve().then(fn).catch(() => fallback) : Promise.resolve(fallback);

export const round2 = (n: number) => Math.round(n * 100) / 100;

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

export function toSar(amount: number, currency: string | null | undefined, rates: Record<string, number>): number {
  const code = (currency || "SAR").toUpperCase();
  const rounded = round2(amount);
  if (!rounded || code === "SAR") return rounded;
  const sarRate = rates.SAR > 0 ? rates.SAR : FALLBACK_RATES_TO_USD.SAR;
  const srcRate = rates[code];
  return srcRate > 0 ? round2((amount / srcRate) * sarRate) : rounded;
}

export function sumByDay<T>(
  rows: T[],
  getDate: (r: T) => Date | string | null | undefined,
  getVal: (r: T) => number
) {
  const map = new Map<string, number>();
  for (const row of rows) {
    const key = toIsoDay(getDate(row));
    if (key) map.set(key, round2((map.get(key) ?? 0) + getVal(row)));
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

export function sumRecurringMrrRows(rows: MrrRow[], rateMap: Record<string, number>): number {
  let total = 0;
  for (const r of rows) {
    const cycle = String(r.billingCycle || "").toUpperCase();
    if (cycle === "LIFETIME") continue;
    const rawAmount = Number(r._sum?.amountPaid ?? r._sum?.amountTotal ?? r.amountPaid ?? 0);
    const sar = toSar(rawAmount, r.currency, rateMap);
    total += cycle === "YEARLY" ? sar / 12 : sar;
  }
  return round2(total);
}

export async function fetchActiveSubscriptionMrrRows(now: Date): Promise<MrrRow[]> {
  const activeWhere = {
    ...getActiveSubscriptionWhere(now),
    user: { isDeleted: false },
    billingCycle: { not: "LIFETIME" },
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

export async function fetchDailyRevenueRows(sinceDate: Date, hasQueryRaw: boolean): Promise<DayRevenueRow[]> {
  if (hasQueryRaw) {
    return prisma.$queryRaw<Array<{ day: string; currency: string; total: number }>>`
      SELECT TO_CHAR("createdAt", 'YYYY-MM-DD') AS day, "currency", COALESCE(SUM("amountTotal"), 0)::float AS total
      FROM "FinancialInvoice" WHERE "status" = 'PAID' AND "createdAt" >= ${sinceDate}
      GROUP BY TO_CHAR("createdAt", 'YYYY-MM-DD'), "currency"`;
  }
  if (!prisma.financialInvoice?.groupBy) return [];
  const rows = await prisma.financialInvoice.groupBy({
    by: ["createdAt", "currency"],
    where: { status: "PAID", createdAt: { gte: sinceDate } },
    _sum: { amountTotal: true },
  });
  return rows as DayRevenueRow[];
}

export async function fetchDailyUserRows(sinceDate: Date, hasQueryRaw: boolean): Promise<DayUserRow[]> {
  if (hasQueryRaw) {
    return prisma.$queryRaw<Array<{ day: string; count: number }>>`
      SELECT TO_CHAR("createdAt", 'YYYY-MM-DD') AS day, COUNT(*)::int AS count
      FROM "User" WHERE "createdAt" >= ${sinceDate}
      GROUP BY TO_CHAR("createdAt", 'YYYY-MM-DD')`;
  }
  if (!prisma.user?.groupBy) return [];
  const rows = await prisma.user.groupBy({
    by: ["createdAt"],
    where: { createdAt: { gte: sinceDate } },
    _count: { _all: true },
  });
  return rows as DayUserRow[];
}
