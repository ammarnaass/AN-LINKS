import type { Prisma, PrismaClient } from "@prisma/client";
import { PAID_ORDER_STATUSES } from "@/shared/lib/revenue-aggregation";
import { BASELINE_RATES_TO_USD, convertMoney, roundMoney } from "@/shared/lib/money";
import {
  fetchCurrencyRatesRows,
  getActiveAdminGrantWhere,
  getActiveSubscriptionWhere,
  type CurrencyConfigClientLike,
} from "@/shared/server";
import { getActiveCurrencyCatalog, type CurrencyCatalogDbLike } from "@/shared/server/currency-catalog.server";
import {
  aggregateBookingsSar,
  aggregateDigitalOrdersSar,
  aggregateLedgerMovementsSar,
  createBalanceCurrencyConverter,
  type BalancePayoutRequestRow,
} from "./payout-balance-math.helper";

/** Compute multi-currency normalized creator earnings, withdrawn total, and available payout balance. */
export async function computeBalanceWithDb(
  db: PrismaClient | Prisma.TransactionClient,
  userId: string,
  excludePayoutId?: string,
  targetCurrency = "SAR"
) {
  const resolvedTarget = (targetCurrency || "SAR").trim().toUpperCase();
  const hasOrderFindMany = typeof db.digitalOrder?.findMany === "function";
  const hasAffiliateFindMany = typeof db.affiliateCommissionLog?.findMany === "function";

  const [ordersList, ordersAgg, bookings, userSub, activeGrant, requests, affiliateLogs, affiliateAgg, ledgerRows, currencies, catalog] =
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
        select: { amountPaid: true, creatorNetAmount: true, currency: true, isSandbox: true, service: { select: { price: true, currency: true } } },
      }),
      db.userSubscription.findFirst({
        where: { userId, ...getActiveSubscriptionWhere() },
        include: { plan: { include: { quotas: true } } },
      }),
      typeof (db as unknown as { adminSubscriptionGrant?: { findFirst?: unknown } }).adminSubscriptionGrant?.findFirst === "function"
        ? (db as unknown as {
            adminSubscriptionGrant: {
              findFirst: (args: unknown) => Promise<{ plan?: { quotas?: { storeCommissionRate?: number | null } | null } | null } | null>;
            };
          }).adminSubscriptionGrant.findFirst({
            where: { userId, ...getActiveAdminGrantWhere() },
            orderBy: { createdAt: "desc" },
            include: { plan: { include: { quotas: true } } },
          })
        : Promise.resolve(null),
      db.payoutRequest.findMany({
        where: { userId, status: { in: ["PENDING", "APPROVED", "PROCESSING", "TRANSFERRED"] } },
        select: { id: true, amount: true, currency: true, status: true },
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
      fetchCurrencyRatesRows({ db: db as unknown as CurrencyConfigClientLike }),
      getActiveCurrencyCatalog(db as unknown as CurrencyCatalogDbLike),
    ]);

  const effectiveCurrencies = currencies.length > 0 ? currencies : catalog.currencies;
  const toTarget = createBalanceCurrencyConverter(effectiveCurrencies, resolvedTarget);
  const rateMap: Record<string, number> = { ...BASELINE_RATES_TO_USD };
  for (const row of effectiveCurrencies) {
    if (row?.code && Number(row.exchangeRateToUSD) > 0) {
      rateMap[row.code.toUpperCase()] = Number(row.exchangeRateToUSD);
    }
  }

  const commissionRate =
    activeGrant?.plan?.quotas?.storeCommissionRate ??
    userSub?.plan?.quotas?.storeCommissionRate ??
    5.0;
  const { ordersGross, ordersNet } = aggregateDigitalOrdersSar(ordersList, ordersAgg, commissionRate, toTarget);
  const { bookingsGross, bookingsNet } = aggregateBookingsSar(bookings, toTarget);

  const activeRequests = excludePayoutId
    ? requests.filter((r: BalancePayoutRequestRow) => r.id !== excludePayoutId)
    : requests;
  const activeRequestIds = new Set(
    activeRequests.filter((r) => ["PENDING", "APPROVED", "PROCESSING", "TRANSFERRED"].includes(r.status)).map((r) => r.id).filter(Boolean)
  );
  const emptyRejectedIds = new Set<string>();

  const { refundClawbacks, ledgerAdjustments, creatorAffiliateCredits } = aggregateLedgerMovementsSar(
    ledgerRows,
    activeRequestIds,
    emptyRejectedIds,
    toTarget
  );

  const platformAffiliateEarnings = Array.isArray(affiliateLogs)
    ? affiliateLogs.reduce((acc, log) => acc + toTarget(Number(log.commissionAmount) || 0, log.currency), 0)
    : toTarget(affiliateAgg?._sum?.commissionAmount ?? 0, "SAR");

  const grossSales = ordersGross + bookingsGross;
  const netStoreEarnings = ordersNet + bookingsNet;
  const settledAffiliateEarnings = platformAffiliateEarnings + creatorAffiliateCredits;
  const totalEarnings = netStoreEarnings + settledAffiliateEarnings;

  const totalWithdrawn = activeRequests
    .filter((r: BalancePayoutRequestRow) => r.status === "TRANSFERRED")
    .reduce((sum, r) => sum + toTarget(r.amount, r.currency || "SAR"), 0);

  const pendingWithdrawal = activeRequests
    .filter((r: BalancePayoutRequestRow) => r.status === "PENDING" || r.status === "APPROVED" || r.status === "PROCESSING")
    .reduce((sum, r) => sum + toTarget(r.amount, r.currency || "SAR"), 0);

  const availableBalanceRaw = Math.max(0, totalEarnings - totalWithdrawn - pendingWithdrawal - refundClawbacks + ledgerAdjustments);
  const availableBalance = roundMoney(availableBalanceRaw, resolvedTarget);
  const minWithdrawal =
    resolvedTarget === "SAR"
      ? 50.0
      : convertMoney({
          amount: 50,
          fromCurrency: "SAR",
          toCurrency: resolvedTarget,
          rates: rateMap,
          fallbackRates: BASELINE_RATES_TO_USD,
        });

  return {
    grossSales: roundMoney(grossSales, resolvedTarget),
    storeNetEarnings: roundMoney(netStoreEarnings, resolvedTarget),
    affiliateEarnings: roundMoney(settledAffiliateEarnings, resolvedTarget),
    refundClawbacks: roundMoney(refundClawbacks, resolvedTarget),
    totalEarnings: roundMoney(totalEarnings, resolvedTarget),
    commissionRate,
    totalWithdrawn: roundMoney(totalWithdrawn, resolvedTarget),
    pendingWithdrawal: roundMoney(pendingWithdrawal, resolvedTarget),
    availableBalance,
    currency: resolvedTarget,
    baseCurrency: catalog.baseCurrency,
    minWithdrawal,
  };
}
