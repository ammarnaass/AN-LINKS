import { prisma } from "@/shared/db";
import { resolveMediaEntitlementSecret } from "@/shared/lib/media-entitlement-secret";
import { createEntitlementToken } from "@/features/bio/server";
import {
  fulfillDigitalOrderItem,
  resolvePrimaryCoursePortalUrl,
  runPaidOrderSideEffects,
} from "@/features/products/server";
import type { CaptureExpectedAmounts } from "@/features/payments/server";

/** Dispatch post-capture side effects (emails, CRM, WhatsApp, affiliate, bundle/bump fulfillment). */
export async function finalizeCapturedOrderFulfillment(params: {
  existing: {
    id: string;
    productId: string;
    buyerEmail: string;
    affiliateCode?: string | null;
    preferredLocale?: string | null;
    product: { title: string; productType: string; bundleProductIds: string[] };
  };
  updated: {
    id: string;
    createdAt: Date;
    creatorId: string;
    productId: string;
    buyerEmail: string;
    buyerPhone: string | null;
    currency: string;
    gatewayCode: string | null;
    isSandbox: boolean;
    deliveryUrl: string | null;
    preferredLocale?: string | null;
  };
  totalGrossAmount: number;
  capturedBumpsCount: number;
  capturedBumps: Array<{
    id: string;
    creatorId: string;
    productId: string;
    buyerEmail: string | null;
    deliveryUrl: string | null;
    product?: { title: string; productType: string; bundleProductIds: string[]; vaultAssetKey: string | null; fileUrl: string | null } | null;
  }>;
  expected?: CaptureExpectedAmounts;
}) {
  const { existing, updated, totalGrossAmount, capturedBumpsCount, capturedBumps } = params;
  const isGated = existing.product.productType === "LOCKED_MEDIA";
  const entitlementToken = isGated
    ? createEntitlementToken(existing.productId, existing.buyerEmail, resolveMediaEntitlementSecret())
    : null;

  const creatorProfile = updated.buyerPhone
    ? await prisma.profile?.findUnique?.({ where: { userId: updated.creatorId }, select: { whatsappAlertsEnabled: true } }).catch(() => null)
    : null;

  const { coursePortalUrl, bundleDeliverables } = await runPaidOrderSideEffects({
    orderId: updated.id,
    createdAt: updated.createdAt,
    creatorId: updated.creatorId,
    whatsappEnabled: Boolean(creatorProfile?.whatsappAlertsEnabled),
    productId: updated.productId,
    productTitle: existing.product.title,
    productType: existing.product.productType,
    bundleProductIds: existing.product.bundleProductIds,
    buyerEmail: updated.buyerEmail,
    buyerPhone: updated.buyerPhone,
    amount: totalGrossAmount,
    currency: updated.currency,
    gatewayCode: updated.gatewayCode || "unknown",
    isSandbox: updated.isSandbox,
    hasOrderBump: capturedBumpsCount > 0,
    affiliateCode: existing.affiliateCode,
    deliveryUrl: updated.deliveryUrl,
    locale: updated.preferredLocale ?? existing.preferredLocale,
  });

  const persistedDeliveryUrl = resolvePrimaryCoursePortalUrl(coursePortalUrl, bundleDeliverables);
  if (persistedDeliveryUrl && typeof prisma.digitalOrder?.update === "function") {
    await prisma.digitalOrder.update({ where: { id: updated.id }, data: { deliveryUrl: persistedDeliveryUrl } }).catch(() => {});
  }

  for (const bump of capturedBumps) {
    if (!bump.product) continue;
    await fulfillDigitalOrderItem({
      orderId: bump.id,
      creatorId: bump.creatorId,
      productId: bump.productId,
      productTitle: bump.product.title,
      productType: bump.product.productType,
      bundleProductIds: bump.product.bundleProductIds,
      buyerEmail: bump.buyerEmail || updated.buyerEmail,
      vaultAssetKey: bump.product.vaultAssetKey,
      fileUrl: bump.product.fileUrl,
      existingDeliveryUrl: bump.deliveryUrl,
    });
  }

  return { alreadyPaid: false, order: updated, entitlementToken, bundleDeliverables };
}
