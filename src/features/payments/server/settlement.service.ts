import { prisma } from "@/shared/db";
import { getActiveSubscriptionWhere } from "@/shared/server";
import {
  CurrencySpecInput,
  convertMoney,
  roundMoney,
} from "@/shared/lib/money";

export interface CommerceSettlementInput {
  amount: number;
  commissionRate: number;
  gatewayFeePercentage?: number | null;
  gatewayFeeFixed?: number | null;
  gatewayFeeFixedCurrency?: string | null;
  orderCurrency?: string | null;
  specs?: CurrencySpecInput;
  rates?: Record<string, number>;
  isSandbox?: boolean;
}

export interface CommerceSettlementResult {
  platformCommission: number;
  gatewayFeeAmount: number;
  creatorNetAmount: number;
}

/**
 * Computes consistent platform commission, PSP gateway fee, and net creator earnings
 * across digital store checkouts and paid 1:1 consultation bookings, normalizing fixed PSP
 * fees from `gatewayFeeFixedCurrency` into `orderCurrency` before deduction.
 */
export function calculateCommerceSettlement(input: CommerceSettlementInput): CommerceSettlementResult {
  const targetCurrency = (input.orderCurrency || "SAR").toUpperCase();
  const gross = Math.max(0, Number(input.amount) || 0);
  if (gross <= 0 || input.isSandbox) {
    return {
      platformCommission: 0,
      gatewayFeeAmount: 0,
      creatorNetAmount: 0,
    };
  }

  const pct = Math.max(0, Number(input.gatewayFeePercentage) || 0);
  const rawFixed = Math.max(0, Number(input.gatewayFeeFixed) || 0);
  const fixedCurr = (input.gatewayFeeFixedCurrency || targetCurrency).toUpperCase();
  const normalizedFixed =
    rawFixed > 0 && fixedCurr !== targetCurrency
      ? convertMoney({
          amount: rawFixed,
          fromCurrency: fixedCurr,
          toCurrency: targetCurrency,
          specs: input.specs,
          rates: input.rates,
        })
      : rawFixed;

  const gatewayFeeAmount = roundMoney((gross * pct) / 100 + normalizedFixed, targetCurrency);
  const platformCommission = roundMoney(gross * ((Number(input.commissionRate) || 0) / 100), targetCurrency);
  const creatorNetAmount = Math.max(
    0,
    roundMoney(gross - platformCommission - gatewayFeeAmount, targetCurrency)
  );

  return {
    platformCommission,
    gatewayFeeAmount,
    creatorNetAmount,
  };
}

export async function resolveCreatorPlanCommissionRate(
  db: Pick<typeof prisma, "userSubscription">,
  creatorId: string
): Promise<number> {
  if (typeof db?.userSubscription?.findFirst !== "function") {
    return 10.0;
  }
  const sub = await db.userSubscription.findFirst({
    where: { userId: creatorId, ...getActiveSubscriptionWhere() },
    include: { plan: { include: { quotas: true } } },
  });
  return sub?.plan?.quotas?.storeCommissionRate ?? 10.0;
}
