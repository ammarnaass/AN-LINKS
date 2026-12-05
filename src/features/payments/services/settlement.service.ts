import { prisma } from "@/shared/db";
import { getActiveSubscriptionWhere } from "@/features/subscriptions/server/active-subscription.helper";

export interface CommerceSettlementInput {
  amount: number;
  commissionRate: number;
  gatewayFeePercentage?: number | null;
  gatewayFeeFixed?: number | null;
  isSandbox?: boolean;
}

export interface CommerceSettlementResult {
  platformCommission: number;
  gatewayFeeAmount: number;
  creatorNetAmount: number;
}

/**
 * Computes consistent platform commission, PSP gateway fee, and net creator earnings
 * across digital store checkouts and paid 1:1 consultation bookings.
 */
export function calculateCommerceSettlement(input: CommerceSettlementInput): CommerceSettlementResult {
  const gross = Math.max(0, Number(input.amount) || 0);
  if (gross <= 0 || input.isSandbox) {
    return {
      platformCommission: 0,
      gatewayFeeAmount: 0,
      creatorNetAmount: 0,
    };
  }

  const pct = Math.max(0, Number(input.gatewayFeePercentage) || 0);
  const fixed = Math.max(0, Number(input.gatewayFeeFixed) || 0);
  const gatewayFeeAmount = Math.round(((gross * pct) / 100 + fixed) * 100) / 100;
  const platformCommission = Math.round(gross * ((Number(input.commissionRate) || 0) / 100) * 100) / 100;
  const creatorNetAmount = Math.max(0, Math.round((gross - platformCommission - gatewayFeeAmount) * 100) / 100);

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
