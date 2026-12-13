import type { Prisma } from "@prisma/client";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import { getCheckoutStatusText } from "@/shared/i18n/utils/mailer-i18n";
import { incrementCreatorCouponAtomicTx, incrementProductSalesAtomicTx } from "./atomic-commerce-guards.helper";

/** Records sales counter, coupon usage, and creator ledger credit inside checkout transaction. */
export async function applyImmediateOrderPaidEffectsTx(params: {
  tx: Prisma.TransactionClient;
  productId: string;
  productTitle: string;
  creatorId: string;
  orderId: string;
  currency: string;
  appliedCouponCode: string | null;
  isSandboxOrder: boolean;
  creatorNetAmount: number;
  stockLimit?: number | null;
}) {
  const { tx } = params;
  if (!params.isSandboxOrder) {
    await incrementProductSalesAtomicTx({ tx, productId: params.productId, stockLimit: params.stockLimit });
  }
  if (params.appliedCouponCode) {
    await incrementCreatorCouponAtomicTx({
      tx,
      creatorId: params.creatorId,
      couponCode: params.appliedCouponCode,
      throwOnExhausted: true,
    });
  }
  if (typeof tx.creatorLedgerEntry?.upsert === "function" && !params.isSandboxOrder && params.creatorNetAmount > 0) {
    await tx.creatorLedgerEntry.upsert({
      where: { idempotencyKey: `order:${params.orderId}` },
      update: {},
      create: {
        userId: params.creatorId,
        type: "CREDIT",
        sourceType: "DIGITAL_ORDER",
        sourceId: params.orderId,
        amount: params.creatorNetAmount,
        currency: params.currency,
        description: `بيع منتج رقمي: ${params.productTitle}`,
        idempotencyKey: `order:${params.orderId}`,
      },
    });
  }
}

/** Resolves the localized confirmation message returned from digital store checkout. */
export function buildCheckoutResponseMessage(params: {
  isPendingLive: boolean;
  productType: string;
  isGatedMedia: boolean;
  coursePortalUrl: string | null;
  locale?: Locale | string | null;
}): string {
  return getCheckoutStatusText(params, params.locale);
}
