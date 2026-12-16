import crypto from "node:crypto";
import { prisma } from "@/shared/db";
import { CurrencySpecInput, roundMoney } from "@/shared/lib/money";
import { createEntitlementToken, resolveMediaEntitlementSecret } from "@/features/bio/server";
import { calculateCommerceSettlement, resolveCreatorPlanCommissionRate } from "@/features/payments/server";

/** Computes parent product commission/fee splits, entitlement token, and claim cookie signature. */
export async function computeBioCheckoutSettlement(params: {
  creatorId: string;
  productId: string;
  productType: string;
  buyerEmail: string;
  finalUnitAmount: number;
  totalPayableAmount: number;
  hasBump: boolean;
  bumpPrice: number;
  gatewayFeePercentage: number;
  gatewayFeeFixed: number;
  gatewayFeeFixedCurrency?: string;
  orderCurrency?: string;
  specs?: CurrencySpecInput;
  isSandboxOrder: boolean;
  isPendingLive: boolean;
  clientReferenceId: string | null;
}) {
  const orderCurr = (params.orderCurrency || "SAR").toUpperCase();
  const platformCommissionRate = await resolveCreatorPlanCommissionRate(prisma, params.creatorId);
  const totalSettlement = calculateCommerceSettlement({
    amount: params.totalPayableAmount,
    commissionRate: platformCommissionRate,
    gatewayFeePercentage: params.gatewayFeePercentage,
    gatewayFeeFixed: params.gatewayFeeFixed,
    gatewayFeeFixedCurrency: params.gatewayFeeFixedCurrency,
    orderCurrency: orderCurr,
    specs: params.specs,
    isSandbox: params.isSandboxOrder,
  });
  const pct = Math.max(0, Number(params.gatewayFeePercentage) || 0);
  const bumpGatewayFee =
    params.hasBump && !params.isSandboxOrder ? roundMoney(params.bumpPrice * (pct / 100), orderCurr) : 0;
  const gatewayFeeAmount =
    params.finalUnitAmount > 0 ? Math.max(0, roundMoney(totalSettlement.gatewayFeeAmount - bumpGatewayFee, orderCurr)) : 0;
  const parentCommission = params.isSandboxOrder
    ? 0
    : roundMoney(params.finalUnitAmount * (platformCommissionRate / 100), orderCurr);
  const creatorNetAmount = params.isSandboxOrder
    ? 0
    : Math.max(0, roundMoney(params.finalUnitAmount - parentCommission - gatewayFeeAmount, orderCurr));

  const isGatedMedia = params.productType === "LOCKED_MEDIA";
  const entitlementToken =
    !params.isPendingLive && isGatedMedia
      ? createEntitlementToken(params.productId, params.buyerEmail, resolveMediaEntitlementSecret())
      : null;

  const claimSig = params.isPendingLive
    ? crypto.createHmac("sha256", resolveMediaEntitlementSecret()).update(`claim:${params.clientReferenceId}`).digest("hex")
    : null;

  return {
    platformCommissionRate,
    gatewayFeeAmount,
    creatorNetAmount,
    isGatedMedia,
    entitlementToken,
    claimSig,
  };
}
