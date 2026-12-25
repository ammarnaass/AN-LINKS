import { prisma } from "@/shared/db";
import { roundMoney } from "@/shared/lib/money";
import { getActiveSubscriptionWhere } from "@/features/subscriptions/server";
import { toCurrency } from "./admin-analytics-currency.helper";

export type MrrRow = {
  currency?: string | null;
  billingCycle?: string | null;
  amountPaid?: number | null;
  _sum?: { amountTotal?: number | null; amountPaid?: number | null };
};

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
