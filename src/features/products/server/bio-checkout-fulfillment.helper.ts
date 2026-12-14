import { prisma } from "@/shared/db";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";
import { assertProductStockAvailableWithPending } from "./atomic-commerce-guards.helper";
import { runPaidOrderSideEffects } from "./checkout-fulfillment.service";
import { resolvePrimaryCoursePortalUrl } from "./order-access-email.helper";

/** Loads active creator and product for bio checkout and ensures stock is available. */
export async function loadBioCheckoutTarget(
  username: string,
  productId: string,
  t: ReturnType<typeof getPublicApiCopy>
) {
  const creator = await prisma.user.findUnique({
    where: { username: username.toLowerCase().trim() },
    select: { id: true, isSuspended: true, profile: { select: { whatsappAlertsEnabled: true } } },
  });
  if (!creator || creator.isSuspended) {
    return { ok: false as const, status: 404, error: t.accountUnavailable };
  }

  const product = await prisma.digitalProduct.findFirst({
    where: { id: productId, creatorId: creator.id, isActive: true },
  });
  if (!product) return { ok: false as const, status: 404, error: t.productUnavailable };

  try {
    await assertProductStockAvailableWithPending(product);
  } catch {
    return { ok: false as const, status: 409, error: t.stockExhausted };
  }

  return { ok: true as const, creator, product };
}

/** Runs immediate paid order side effects and resolves primary delivery URL for non-pending orders. */
export async function fulfillImmediateBioOrder(params: {
  orderId: string;
  createdAt: Date;
  creatorId: string;
  whatsappEnabled: boolean;
  productId: string;
  productTitle: string;
  productType: string;
  bundleProductIds: string[];
  buyerEmail: string;
  buyerPhone: string | null;
  amount: number;
  currency: string;
  gatewayCode: string;
  isSandbox: boolean;
  hasOrderBump: boolean;
  affiliateCode: string | null;
  deliveryUrl: string | null;
  locale: Locale;
}) {
  const sideEffects = await runPaidOrderSideEffects(params);
  const coursePortalUrl = sideEffects.coursePortalUrl;
  const bundleDeliverables = sideEffects.bundleDeliverables;
  const primaryDeliveryUrl = resolvePrimaryCoursePortalUrl(coursePortalUrl, bundleDeliverables);
  if (primaryDeliveryUrl && typeof prisma.digitalOrder?.update === "function") {
    await prisma.digitalOrder
      .update({ where: { id: params.orderId }, data: { deliveryUrl: primaryDeliveryUrl } })
      .catch(() => {});
  }
  return { coursePortalUrl, bundleDeliverables, primaryDeliveryUrl };
}
