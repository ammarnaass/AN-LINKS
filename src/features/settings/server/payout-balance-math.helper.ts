import { BASELINE_RATES_TO_USD, convertMoney } from "@/shared/lib/money";

export interface BalanceBookingRow {
  amountPaid: number;
  creatorNetAmount: number;
  currency?: string | null;
  isSandbox?: boolean;
  service?: { price?: number; currency?: string | null } | null;
}

export interface BalancePayoutRequestRow {
  id: string;
  amount: number;
  currency?: string | null;
  status: string;
}

export interface BalanceCurrencyRow {
  code: string;
  exchangeRateToUSD: number;
}

export interface BalanceLedgerRow {
  type: string;
  sourceType: string;
  sourceId: string | null;
  amount: number;
  currency: string;
  idempotencyKey?: string | null;
}

/** Build a currency-to-target converter backed by DB rates with deterministic baseline fallback. */
export function createBalanceCurrencyConverter(currencies: unknown, targetCurrency = "SAR") {
  const list = Array.isArray(currencies) ? (currencies as BalanceCurrencyRow[]) : [];
  const rateMap: Record<string, number> = { ...BASELINE_RATES_TO_USD };
  for (const row of list) {
    if (row?.code && Number(row.exchangeRateToUSD) > 0) {
      rateMap[row.code.toUpperCase()] = Number(row.exchangeRateToUSD);
    }
  }
  const target = (targetCurrency || "SAR").toUpperCase();

  return (amount: number, currency?: string | null): number => {
    const code = (currency || "SAR").toUpperCase();
    if (code === target) return Number(amount) || 0;
    return convertMoney({
      amount,
      fromCurrency: code,
      toCurrency: target,
      rates: rateMap,
      fallbackRates: BASELINE_RATES_TO_USD,
    });
  };
}

/** Build a currency-to-SAR converter backed by DB rates with deterministic baseline fallback. */
export function createBalanceSarConverter(currencies: unknown) {
  return createBalanceCurrencyConverter(currencies, "SAR");
}

/** Aggregate digital orders gross & creator net amounts in the requested target currency. */
export function aggregateDigitalOrdersSar(
  ordersList: Array<{ amount: number; creatorNetAmount?: number | null; currency?: string | null }> | null,
  ordersAgg: { _sum?: { amount?: number | null; creatorNetAmount?: number | null } } | null,
  commissionRate: number,
  toTarget: (amount: number, currency?: string | null) => number
) {
  let ordersGross = 0;
  let ordersNet = 0;
  if (Array.isArray(ordersList)) {
    for (const o of ordersList) {
      const grossTarget = toTarget(Number(o.amount) || 0, o.currency);
      const netTarget =
        typeof o.creatorNetAmount === "number"
          ? toTarget(o.creatorNetAmount, o.currency)
          : grossTarget * (1 - commissionRate / 100);
      ordersGross += grossTarget;
      ordersNet += netTarget;
    }
    return { ordersGross, ordersNet };
  }
  const rawGross = ordersAgg?._sum?.amount ?? 0;
  ordersGross = toTarget(rawGross, "SAR");
  const snapshotted = ordersAgg?._sum?.creatorNetAmount;
  ordersNet = typeof snapshotted === "number" ? toTarget(snapshotted, "SAR") : ordersGross * (1 - commissionRate / 100);
  return { ordersGross, ordersNet };
}

/** Aggregate non-sandbox consultation booking gross & creator net amounts in target currency. */
export function aggregateBookingsSar(
  bookings: BalanceBookingRow[],
  toTarget: (amount: number, currency?: string | null) => number
) {
  const live = bookings.filter((b) => b?.isSandbox !== true);
  const bookingsGross = live.reduce(
    (sum, b) => sum + toTarget(Math.max(0, Number(b.amountPaid) || 0), b.currency || b.service?.currency),
    0
  );
  const bookingsNet = live.reduce(
    (sum, b) =>
      sum +
      toTarget(
        b.amountPaid > 0 ? Math.max(0, Number(b.creatorNetAmount) || 0) : 0,
        b.currency || b.service?.currency
      ),
    0
  );
  return { bookingsGross, bookingsNet };
}

/** Aggregate refund clawbacks, affiliate ledger debits/credits, and net adjustments cleanly. */
export function aggregateLedgerMovementsSar(
  ledgerRows: unknown,
  activeRequestIds: Set<string>,
  rejectedRequestIds: Set<string>,
  toTarget: (amount: number, currency?: string | null) => number
) {
  let refundClawbacks = 0;
  let ledgerAdjustments = 0;
  let creatorAffiliateCredits = 0;

  for (const entry of Array.isArray(ledgerRows) ? (ledgerRows as BalanceLedgerRow[]) : []) {
    const amtTarget = toTarget(Number(entry.amount) || 0, entry.currency);
    if (entry.sourceType === "REFUND" && entry.type === "DEBIT") {
      refundClawbacks += amtTarget;
    } else if (entry.sourceType === "AFFILIATE_COMMISSION_DEDUCTION" && entry.type === "DEBIT") {
      ledgerAdjustments -= amtTarget;
    } else if (entry.sourceType === "CREATOR_AFFILIATE_CREDIT" && entry.type === "CREDIT") {
      creatorAffiliateCredits += amtTarget;
    } else if (entry.sourceType === "ADJUSTMENT") {
      const idem = entry.idempotencyKey;
      const isPayoutReversal =
        (typeof idem === "string" && idem.startsWith("payout_reject:")) ||
        Boolean(entry.sourceId && rejectedRequestIds.has(entry.sourceId));
      if (isPayoutReversal && entry.type === "CREDIT" && (!entry.sourceId || !activeRequestIds.has(entry.sourceId))) {
        continue;
      }
      ledgerAdjustments += entry.type === "CREDIT" ? amtTarget : -amtTarget;
    }
  }
  return { refundClawbacks, ledgerAdjustments, creatorAffiliateCredits };
}
