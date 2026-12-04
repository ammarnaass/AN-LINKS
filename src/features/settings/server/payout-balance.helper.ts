import type { Prisma, PrismaClient } from "@prisma/client";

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
  userId: string
) {
  const hasOrderFindMany = typeof db.digitalOrder?.findMany === "function";
  const [ordersList, ordersAgg, bookings, userSub, requests, affiliateAgg, ledgerRows, currencies] =
    await Promise.all([
      hasOrderFindMany
        ? db.digitalOrder.findMany({
            where: { creatorId: userId, status: "PAID", isSandbox: false },
            select: { amount: true, creatorNetAmount: true, currency: true },
          })
        : Promise.resolve(null),
      !hasOrderFindMany
        ? db.digitalOrder.aggregate({
            where: { creatorId: userId, status: "PAID", isSandbox: false },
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
      db.affiliateCommissionLog.aggregate({
        where: { referrerId: userId, status: { in: ["CLEARED", "PAID"] } },
        _sum: { commissionAmount: true },
      }),
      typeof db.creatorLedgerEntry?.findMany === "function"
        ? db.creatorLedgerEntry.findMany({
            where: {
              userId,
              sourceType: {
                in: ["REFUND", "ADJUSTMENT", "CREATOR_AFFILIATE_CREDIT", "AFFILIATE_COMMISSION_DEDUCTION"],
              },
            },
            select: { type: true, sourceType: true, sourceId: true, amount: true, currency: true },
          })
        : Promise.resolve([]),
      typeof db.currencyConfig?.findMany === "function"
        ? db.currencyConfig.findMany({ select: { code: true, exchangeRateToUSD: true } })
        : Promise.resolve([]),
    ]);

  const sarRate =
    Array.isArray(currencies)
      ? currencies.find((c: BalanceCurrencyRow) => c.code === "SAR")?.exchangeRateToUSD || 3.7508
      : 3.7508;
  const toSar = (amount: number, currency?: string | null) => {
    const code = (currency || "SAR").toUpperCase();
    if (code === "SAR") return amount;
    const rate = Array.isArray(currencies)
      ? currencies.find((c: BalanceCurrencyRow) => c.code === code)?.exchangeRateToUSD
      : undefined;
    if (!rate || rate <= 0) {
      const defaults: Record<string, number> = {
        USD: 1.0,
        AED: 3.6725,
        KWD: 0.3075,
        EGP: 50.25,
        EUR: 0.955,
      };
      const def = defaults[code];
      return def ? (amount / def) * sarRate : amount;
    }
    return (amount / rate) * sarRate;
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
      sum + toSar(b.amountPaid > 0 ? b.amountPaid : b.service?.price ?? 0, b.service?.currency),
    0
  );
  const bookingsNet = liveBookings.reduce((sum: number, b: BalanceBookingRow) => {
    const cur = b.service?.currency;
    if (b.amountPaid > 0 || b.creatorNetAmount > 0) return sum + toSar(b.creatorNetAmount, cur);
    return sum + toSar((b.service?.price ?? 0) * (1 - commissionRate / 100), cur);
  }, 0);

  const grossSales = ordersGross + bookingsGross;
  const netStoreEarnings = ordersNet + bookingsNet;
  let creatorAffiliateCredits = 0;

  const activeRequestIds = new Set(requests.map((r: BalancePayoutRequestRow) => r.id).filter(Boolean));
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
      if ((!entry.sourceId || !activeRequestIds.has(entry.sourceId)) && entry.type === "CREDIT") {
        continue;
      }
      ledgerAdjustments += entry.type === "CREDIT" ? amtSar : -amtSar;
    }
  }

  const settledAffiliateEarnings = (affiliateAgg?._sum?.commissionAmount ?? 0) + creatorAffiliateCredits;
  const totalEarnings = netStoreEarnings + settledAffiliateEarnings;

  const totalWithdrawn = requests
    .filter((r: BalancePayoutRequestRow) => r.status === "TRANSFERRED")
    .reduce((sum: number, r: BalancePayoutRequestRow) => sum + r.amount, 0);

  const pendingWithdrawal = requests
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
