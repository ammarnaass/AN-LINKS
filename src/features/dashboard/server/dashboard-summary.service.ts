import { prisma } from "@/shared/db";
import { PAID_ORDER_STATUSES, summarizePaidRevenueByCurrency } from "@/features/orders/server/revenue-aggregation.helper";

export interface DashboardSummaryData {
  activeSubscribers: number;
  upcomingBookings: number;
  activeServicesCount: number;
  nextClientName: string | null;
  nextBookingTime: string | null;
  netRevenue30d: number;
  primaryCurrency?: string;
  currencyCount?: number;
  paidOrdersCount: number;
  aiGenerations: number;
  webhookConfigured: boolean;
}

/**
 * Fetches aggregated SQL counts and sums for the Main Dashboard executive strip.
 * Zero PII rows returned; zero hardcoded mock constants.
 */
export async function getDashboardSummaryData(
  userId: string,
  dbClient: typeof prisma = prisma
): Promise<DashboardSummaryData> {
  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const [
    activeSubscribers,
    upcomingBookings,
    nextBooking,
    activeServicesCount,
    ordersAgg,
    profileRow,
    webhookCount,
  ] = await Promise.all([
    dbClient.creatorSubscriber.count({
      where: { creatorId: userId, status: "ACTIVE" },
    }),
    dbClient.appointmentBooking.count({
      where: { creatorId: userId, status: "CONFIRMED", startTime: { gt: now } },
    }),
    dbClient.appointmentBooking.findFirst({
      where: { creatorId: userId, status: "CONFIRMED", startTime: { gt: now } },
      orderBy: { startTime: "asc" },
      select: { clientName: true, startTime: true },
    }),
    dbClient.consultationService.count({
      where: { creatorId: userId, isActive: true },
    }),
    dbClient.digitalOrder.aggregate({
      where: {
        creatorId: userId,
        status: { in: ["PAID", "DELIVERED", "COMPLETED"] },
        isSandbox: false,
        createdAt: { gte: thirtyDaysAgo },
      },
      _sum: { creatorNetAmount: true, amount: true },
      _count: { _all: true },
    }),
    dbClient.profile.findUnique({
      where: { userId },
      select: { aiPreferences: true },
    }),
    dbClient.creatorWebhookEndpoint.count({
      where: { creatorId: userId, isActive: true },
    }),
  ]);

  let primaryCurrency = "SAR";
  let currencyCount = 1;
  let primaryNetRevenue = Math.round((ordersAgg._sum.creatorNetAmount ?? ordersAgg._sum.amount ?? 0) * 100) / 100;

  if (typeof (dbClient.digitalOrder as unknown as { groupBy?: unknown }).groupBy === "function") {
    const groups = await dbClient.digitalOrder.groupBy({
      by: ["currency"],
      where: {
        creatorId: userId,
        status: { in: [...PAID_ORDER_STATUSES] },
        isSandbox: false,
        createdAt: { gte: thirtyDaysAgo },
      },
      _sum: { creatorNetAmount: true, amount: true },
      _count: { _all: true },
    });
    if (groups.length > 0) {
      const currSummary = summarizePaidRevenueByCurrency(
        groups.map((g) => ({
          currency: g.currency,
          gross: Number((g as { _sum?: { amount?: number | null } })._sum?.amount ?? 0),
          net: Number(
            (g as { _sum?: { creatorNetAmount?: number | null; amount?: number | null } })._sum?.creatorNetAmount ??
              (g as { _sum?: { amount?: number | null } })._sum?.amount ??
              0
          ),
          count: g._count._all ?? 0,
        }))
      );
      primaryCurrency = currSummary.primaryCurrency;
      currencyCount = currSummary.currencyTotals.length;
      primaryNetRevenue = currSummary.primaryNetRevenue;
    }
  }

  const aiObj =
    profileRow?.aiPreferences && typeof profileRow.aiPreferences === "object"
      ? (profileRow.aiPreferences as Record<string, unknown>)
      : {};
  const aiGenerations =
    typeof aiObj.totalGenerations === "number" ? aiObj.totalGenerations : 0;

  return {
    activeSubscribers,
    upcomingBookings,
    activeServicesCount,
    nextClientName: nextBooking?.clientName || null,
    nextBookingTime: nextBooking?.startTime
      ? new Date(nextBooking.startTime).toLocaleTimeString("ar-SA", {
          hour: "2-digit",
          minute: "2-digit",
        })
      : null,
    netRevenue30d: primaryNetRevenue,
    primaryCurrency,
    currencyCount,
    paidOrdersCount: ordersAgg._count._all ?? 0,
    aiGenerations,
    webhookConfigured: webhookCount > 0,
  };
}
