import type { Prisma, PrismaClient } from "@prisma/client";
import { FALLBACK_RATES_TO_USD } from "@/features/subscriptions/services/live-exchange-rates.service";
import { PAID_ORDER_STATUSES } from "@/features/orders/server/revenue-aggregation.helper";

interface BalanceBookingRow {
  amountPaid: number;
  creatorNetAmount: number;
  isSandbox?: boolean;
  service?: { price?: number; currency?: string | null } | null;
}

interface BalancePayoutRequestRow {
  id: string;
  amount: number;
  status: string;
}

interface BalanceCurrencyRow {
  code: string;
  exchangeRateToUSD: number;
}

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
        select: {
          amountPaid: true,
          creatorNetAmount: true,
          isSandbox: true,
          service: { select: { price: true, currency: true } },
        },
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
              sourceType: {
                in: ["REFUND", "ADJUSTMENT", "CREATOR_AFFILIATE_CREDIT", "AFFILIATE_COMMISSION_DEDUCTION"],
              },
            },
            select: { type: true, sourceType: true, sourceId: true, amount: true, currency: true, idempotencyKey: true },
          })
        : Promise.resolve([]),
      typeof db.currencyConfig?.findMany === "function"
        ? Promise.resolve(db.currencyConfig.findMany({ select: { code: true, exchangeRateToUSD: true } })).catch(() => [])
        : Promise.resolve([]),
    ]);

  const sarRate =
    (Array.isArray(currencies)
      ? currencies.find((c: BalanceCurrencyRow) => c.code?.toUpperCase() === "SAR")?.exchangeRateToUSD
      : undefined) || FALLBACK_RATES_TO_USD.SAR;
  const toSar = (amount: number, currency?: string | null) => {
    const code = (currency || "SAR").toUpperCase();
    if (code === "SAR") return amount;
    const rate = Array.isArray(currencies)
      ? currencies.find((c: BalanceCurrencyRow) => c.code?.toUpperCase() === code)?.exchangeRateToUSD
      : undefined;
    const resolved = rate && rate > 0 ? rate : FALLBACK_RATES_TO_USD[code];
    return resolved && resolved > 0 ? (amount / resolved) * sarRate : amount;
  };

  const commissionRate = userSub?.plan?.quotas?.storeCommissionRate ?? 10.0;
  let ordersGross = 0;
  let ordersNet = 0;

  if (Array.isArray(ordersList)) {
    for (const o of ordersList) {
      const grossSar = toSar(Number(o.amount) || 0, o.currency);
      const netSar =
        typeof o.creatorNetAmount === "number"
          ? toSar(o.creatorNetAmount, o.currency)
          : grossSar * (1 - commissionRate / 100);
      ordersGross += grossSar;
      ordersNet += netSar;
    }
  } else {
    ordersGross = ordersAgg?._sum?.amount ?? 0;
    const snapshottedOrdersNet = ordersAgg?._sum?.creatorNetAmount;
    ordersNet =
      typeof snapshottedOrdersNet === "number"
        ? snapshottedOrdersNet
        : ordersGross * (1 - commissionRate / 100);
  }

  const liveBookings = bookings.filter((b: BalanceBookingRow) => b?.isSandbox !== true);
  const bookingsGross = liveBookings.reduce(
    (sum: number, b: BalanceBookingRow) =>
      sum + toSar(Math.max(0, Number(b.amountPaid) || 0), b.service?.currency),
    0
  );
  const bookingsNet = liveBookings.reduce(
    (sum: number, b: BalanceBookingRow) =>
      sum + toSar(b.amountPaid > 0 ? Math.max(0, Number(b.creatorNetAmount) || 0) : 0, b.service?.currency),
    0
  );

  const grossSales = ordersGross + bookingsGross;
  const netStoreEarnings = ordersNet + bookingsNet;
  let creatorAffiliateCredits = 0;

  const activeRequests = excludePayoutId
    ? requests.filter((r: BalancePayoutRequestRow) => r.id !== excludePayoutId)
    : requests;

  const activeRequestIds = new Set(
    activeRequests
      .filter((r: BalancePayoutRequestRow) =>
        ["PENDING", "APPROVED", "PROCESSING", "TRANSFERRED"].includes(r.status)
      )
      .map((r: BalancePayoutRequestRow) => r.id)
      .filter(Boolean)
  );
  const rejectedRequestIds = new Set(
    requests
      .filter((r: BalancePayoutRequestRow) => r.status === "REJECTED")
      .map((r: BalancePayoutRequestRow) => r.id)
      .filter(Boolean)
  );
  let refundClawbacks = 0;
  let ledgerAdjustments = 0;
  for (const entry of Array.isArray(ledgerRows) ? ledgerRows : []) {
    const amtSar = toSar(Number(entry.amount) || 0, entry.currency);
    if (entry.sourceType === "REFUND" && entry.type === "DEBIT") {
      refundClawbacks += amtSar;
    } else if (entry.sourceType === "AFFILIATE_COMMISSION_DEDUCTION" && entry.type === "DEBIT") {
      ledgerAdjustments -= amtSar;
    } else if (entry.sourceType === "CREATOR_AFFILIATE_CREDIT" && entry.type === "CREDIT") {
      creatorAffiliateCredits += amtSar;
    } else if (entry.sourceType === "ADJUSTMENT") {
      const idem = (entry as { idempotencyKey?: string | null }).idempotencyKey;
      const isPayoutReversal =
        (typeof idem === "string" && idem.startsWith("payout_reject:")) ||
        Boolean(entry.sourceId && rejectedRequestIds.has(entry.sourceId));
      if (isPayoutReversal && entry.type === "CREDIT" && (!entry.sourceId || !activeRequestIds.has(entry.sourceId))) {
        continue;
      }
      ledgerAdjustments += entry.type === "CREDIT" ? amtSar : -amtSar;
    }
  }

  let platformAffiliateEarnings = 0;
  if (Array.isArray(affiliateLogs)) {
    for (const log of affiliateLogs) {
      platformAffiliateEarnings += toSar(Number(log.commissionAmount) || 0, log.currency);
    }
  } else {
    platformAffiliateEarnings = affiliateAgg?._sum?.commissionAmount ?? 0;
  }
  const settledAffiliateEarnings = platformAffiliateEarnings + creatorAffiliateCredits;
  const totalEarnings = netStoreEarnings + settledAffiliateEarnings;

  const totalWithdrawn = activeRequests
    .filter((r: BalancePayoutRequestRow) => r.status === "TRANSFERRED")
    .reduce((sum: number, r: BalancePayoutRequestRow) => sum + r.amount, 0);

  const pendingWithdrawal = activeRequests
    .filter((r: BalancePayoutRequestRow) => r.status === "PENDING" || r.status === "APPROVED" || r.status === "PROCESSING")
    .reduce((sum: number, r: BalancePayoutRequestRow) => sum + r.amount, 0);

  const availableBalance = Math.max(
    0,
    totalEarnings - totalWithdrawn - pendingWithdrawal - refundClawbacks + ledgerAdjustments
  );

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
