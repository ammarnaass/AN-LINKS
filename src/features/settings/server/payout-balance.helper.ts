import type { Prisma, PrismaClient } from "@prisma/client";
import { PAID_ORDER_STATUSES } from "@/shared/lib/revenue-aggregation";
import {
  aggregateBookingsSar,
  aggregateDigitalOrdersSar,
  aggregateLedgerMovementsSar,
  createBalanceSarConverter,
  type BalancePayoutRequestRow,
} from "./payout-balance-math.helper";

/** Compute multi-currency normalized creator earnings, withdrawn total, and available SAR payout balance. */
export async function computeBalanceWithDb(
  db: PrismaClient | Prisma.TransactionClient,
  userId: string,
  excludePayoutId?: string
) {
  const hasOrderFindMany = typeof db.digitalOrder?.findMany === "function";
  const hasAffiliateFindMany = typeof db.affiliateCommissionLog?.findMany === "function";

  const [ordersList, ordersAgg, bookings, userSub, requests, affiliateLogs, affiliateAgg, ledgerRows, currencies] =
    await Promise.all([
      hasOrderFindMany
        ? db.digitalOrder.findMany({
            where: { creatorId: userId, status: { in: [...PAID_ORDER_STATUSES] }, isSandbox: false },
            select: { amount: true, creatorNetAmount: true, currency: true },
          })
        : Promise.resolve(null),
      !hasOrderFindMany
        ? db.digitalOrder.aggregate({
            where: { creatorId: userId, status: { in: [...PAID_ORDER_STATUSES] }, isSandbox: false },
            _sum: { amount: true, creatorNetAmount: true },
          })
        : Promise.resolve(null),
      db.appointmentBooking.findMany({
        where: { creatorId: userId, status: { in: ["CONFIRMED", "COMPLETED"] }, isSandbox: false },
        select: { amountPaid: true, creatorNetAmount: true, isSandbox: true, service: { select: { price: true, currency: true } } },
      }),
      db.userSubscription.findFirst({
        where: { userId, status: { in: ["ACTIVE", "TRIAL"] } },
        include: { plan: { include: { quotas: true } } },
      }),
      db.payoutRequest.findMany({
        where: { userId, status: { in: ["PENDING", "APPROVED", "PROCESSING", "TRANSFERRED"] } },
        select: { id: true, amount: true, status: true },
      }),
      hasAffiliateFindMany
        ? db.affiliateCommissionLog.findMany({
            where: { referrerId: userId, status: { in: ["CLEARED", "PAID"] } },
            select: { commissionAmount: true, currency: true },
          })
        : Promise.resolve(null),
      !hasAffiliateFindMany
        ? db.affiliateCommissionLog.aggregate({
            where: { referrerId: userId, status: { in: ["CLEARED", "PAID"] } },
            _sum: { commissionAmount: true },
          })
        : Promise.resolve(null),
      typeof db.creatorLedgerEntry?.findMany === "function"
        ? db.creatorLedgerEntry.findMany({
            where: {
              userId,
              sourceType: { in: ["REFUND", "ADJUSTMENT", "CREATOR_AFFILIATE_CREDIT", "AFFILIATE_COMMISSION_DEDUCTION"] },
            },
            select: { type: true, sourceType: true, sourceId: true, amount: true, currency: true, idempotencyKey: true },
          })
        : Promise.resolve([]),
      typeof db.currencyConfig?.findMany === "function"
        ? Promise.resolve(db.currencyConfig.findMany({ select: { code: true, exchangeRateToUSD: true } })).catch(() => [])
        : Promise.resolve([]),
    ]);

  const toSar = createBalanceSarConverter(currencies);
  const commissionRate = userSub?.plan?.quotas?.storeCommissionRate ?? 10.0;
  const { ordersGross, ordersNet } = aggregateDigitalOrdersSar(ordersList, ordersAgg, commissionRate, toSar);
  const { bookingsGross, bookingsNet } = aggregateBookingsSar(bookings, toSar);

  const activeRequests = excludePayoutId
    ? requests.filter((r: BalancePayoutRequestRow) => r.id !== excludePayoutId)
    : requests;
  const activeRequestIds = new Set(
    activeRequests.filter((r) => ["PENDING", "APPROVED", "PROCESSING", "TRANSFERRED"].includes(r.status)).map((r) => r.id).filter(Boolean)
  );
  const rejectedRequestIds = new Set(
    requests.filter((r: BalancePayoutRequestRow) => r.status === "REJECTED").map((r) => r.id).filter(Boolean)
  );

  const { refundClawbacks, ledgerAdjustments, creatorAffiliateCredits } = aggregateLedgerMovementsSar(
    ledgerRows,
    activeRequestIds,
    rejectedRequestIds,
    toSar
  );

  const platformAffiliateEarnings = Array.isArray(affiliateLogs)
    ? affiliateLogs.reduce((acc, log) => acc + toSar(Number(log.commissionAmount) || 0, log.currency), 0)
    : affiliateAgg?._sum?.commissionAmount ?? 0;

  const grossSales = ordersGross + bookingsGross;
  const netStoreEarnings = ordersNet + bookingsNet;
  const settledAffiliateEarnings = platformAffiliateEarnings + creatorAffiliateCredits;
  const totalEarnings = netStoreEarnings + settledAffiliateEarnings;
  const totalWithdrawn = activeRequests.filter((r) => r.status === "TRANSFERRED").reduce((sum, r) => sum + r.amount, 0);
  const pendingWithdrawal = activeRequests
    .filter((r) => r.status === "PENDING" || r.status === "APPROVED" || r.status === "PROCESSING")
    .reduce((sum, r) => sum + r.amount, 0);
  const availableBalance = Math.max(0, totalEarnings - totalWithdrawn - pendingWithdrawal - refundClawbacks + ledgerAdjustments);

  return {
    grossSales: Math.round(grossSales * 100) / 100,
    storeNetEarnings: Math.round(netStoreEarnings * 100) / 100,
    affiliateEarnings: Math.round(settledAffiliateEarnings * 100) / 100,
    refundClawbacks: Math.round(refundClawbacks * 100) / 100,
    totalEarnings: Math.round(totalEarnings * 100) / 100,
    commissionRate,
    totalWithdrawn: Math.round(totalWithdrawn * 100) / 100,
    pendingWithdrawal: Math.round(pendingWithdrawal * 100) / 100,
    availableBalance: Math.round(availableBalance * 100) / 100,
    currency: "SAR",
    minWithdrawal: 50.0,
  };
}
