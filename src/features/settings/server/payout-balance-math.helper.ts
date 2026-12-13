import { FALLBACK_RATES_TO_USD } from "@/shared/lib/revenue-aggregation";

export interface BalanceBookingRow {
  amountPaid: number;
  creatorNetAmount: number;
  isSandbox?: boolean;
  service?: { price?: number; currency?: string | null } | null;
}

export interface BalancePayoutRequestRow {
  id: string;
  amount: number;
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

/** Build a currency-to-SAR converter backed by DB rates with deterministic baseline fallback. */
export function createBalanceSarConverter(currencies: unknown) {
  const list = Array.isArray(currencies) ? (currencies as BalanceCurrencyRow[]) : [];
  const sarRate =
    list.find((c) => c.code?.toUpperCase() === "SAR")?.exchangeRateToUSD || FALLBACK_RATES_TO_USD.SAR;

  return (amount: number, currency?: string | null): number => {
    const code = (currency || "SAR").toUpperCase();
    if (code === "SAR") return amount;
    const rate = list.find((c) => c.code?.toUpperCase() === code)?.exchangeRateToUSD;
    const resolved = rate && rate > 0 ? rate : FALLBACK_RATES_TO_USD[code];
    return resolved && resolved > 0 ? (amount / resolved) * sarRate : amount;
  };
}

/** Aggregate digital orders gross & creator net amounts in SAR. */
export function aggregateDigitalOrdersSar(
  ordersList: Array<{ amount: number; creatorNetAmount?: number | null; currency?: string | null }> | null,
  ordersAgg: { _sum?: { amount?: number | null; creatorNetAmount?: number | null } } | null,
  commissionRate: number,
  toSar: (amount: number, currency?: string | null) => number
) {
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
    return { ordersGross, ordersNet };
  }
  ordersGross = ordersAgg?._sum?.amount ?? 0;
  const snapshotted = ordersAgg?._sum?.creatorNetAmount;
  ordersNet = typeof snapshotted === "number" ? snapshotted : ordersGross * (1 - commissionRate / 100);
  return { ordersGross, ordersNet };
}

/** Aggregate non-sandbox consultation booking gross & creator net amounts in SAR. */
export function aggregateBookingsSar(
  bookings: BalanceBookingRow[],
  toSar: (amount: number, currency?: string | null) => number
) {
  const live = bookings.filter((b) => b?.isSandbox !== true);
  const bookingsGross = live.reduce(
    (sum, b) => sum + toSar(Math.max(0, Number(b.amountPaid) || 0), b.service?.currency),
    0
  );
  const bookingsNet = live.reduce(
    (sum, b) => sum + toSar(b.amountPaid > 0 ? Math.max(0, Number(b.creatorNetAmount) || 0) : 0, b.service?.currency),
    0
  );
  return { bookingsGross, bookingsNet };
}

/** Aggregate refund clawbacks, affiliate ledger debits/credits, and net adjustments in SAR. */
export function aggregateLedgerMovementsSar(
  ledgerRows: unknown,
  activeRequestIds: Set<string>,
  rejectedRequestIds: Set<string>,
  toSar: (amount: number, currency?: string | null) => number
) {
  let refundClawbacks = 0;
  let ledgerAdjustments = 0;
  let creatorAffiliateCredits = 0;

  for (const entry of Array.isArray(ledgerRows) ? (ledgerRows as BalanceLedgerRow[]) : []) {
    const amtSar = toSar(Number(entry.amount) || 0, entry.currency);
    if (entry.sourceType === "REFUND" && entry.type === "DEBIT") {
      refundClawbacks += amtSar;
    } else if (entry.sourceType === "AFFILIATE_COMMISSION_DEDUCTION" && entry.type === "DEBIT") {
      ledgerAdjustments -= amtSar;
    } else if (entry.sourceType === "CREATOR_AFFILIATE_CREDIT" && entry.type === "CREDIT") {
      creatorAffiliateCredits += amtSar;
    } else if (entry.sourceType === "ADJUSTMENT") {
      const idem = entry.idempotencyKey;
      const isPayoutReversal =
        (typeof idem === "string" && idem.startsWith("payout_reject:")) ||
        Boolean(entry.sourceId && rejectedRequestIds.has(entry.sourceId));
      if (isPayoutReversal && entry.type === "CREDIT" && (!entry.sourceId || !activeRequestIds.has(entry.sourceId))) {
        continue;
      }
      ledgerAdjustments += entry.type === "CREDIT" ? amtSar : -amtSar;
    }
  }
  return { refundClawbacks, ledgerAdjustments, creatorAffiliateCredits };
}
