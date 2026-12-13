import { prisma } from "@/shared/db";
import { enqueueWebhookEvent } from "@/features/webhooks/server";
import {
  createEntitlementToken,
  resolveMediaEntitlementSecret,
} from "@/features/bio/server";
import { runInBackground } from "@/shared/lib/background-task";
import { fulfillBundleDeliverables, type BundleDeliverableItem } from "./bundle-fulfillment.service";
import { resolveDigitalDeliveryUrl } from "./digital-vault.service";
import {
  resolvePrimaryCoursePortalUrl,
  sendCourseOrBundleAccessEmail,
} from "./order-access-email.helper";
import {
  resolveOrProvisionCourseAccess,
  resolvePreservedBundleDeliverables,
} from "./order-preservation.helper";

export interface FulfillOrderItemInput {
  orderId: string;
  creatorId: string;
  productId: string;
  productTitle: string;
  productType: string;
  bundleProductIds?: string[] | null;
  buyerEmail: string;
  vaultAssetKey?: string | null;
  fileUrl?: string | null;
  existingDeliveryUrl?: string | null;
  preserveExistingEnrollment?: boolean;
  sendAccessEmail?: boolean;
}

export interface FulfillOrderItemResult {
  deliveryUrl: string | null;
  coursePortalUrl: string | null;
  bundleDeliverables: BundleDeliverableItem[];
  entitlementToken: string | null;
}

/** Shared fulfillment helper for parent orders and captured child bump orders across checkout, webhooks, and claim. */
export async function fulfillDigitalOrderItem(
  input: FulfillOrderItemInput
): Promise<FulfillOrderItemResult> {
  if (input.productType === "LOCKED_MEDIA") {
    const entitlementToken = createEntitlementToken(
      input.productId,
      input.buyerEmail,
      resolveMediaEntitlementSecret()
    );
    return { deliveryUrl: null, coursePortalUrl: null, bundleDeliverables: [], entitlementToken };
  }

  if (input.productType === "COURSE" || input.productType === "MEMBERSHIP") {
    const { portalUrl, newlyProvisioned } = await resolveOrProvisionCourseAccess({
      productId: input.productId,
      buyerEmail: input.buyerEmail,
      orderId: input.orderId,
      productType: input.productType,
      existingDeliveryUrl: input.existingDeliveryUrl,
      preserveExisting: input.preserveExistingEnrollment,
    });
    if (newlyProvisioned && portalUrl) {
      if (typeof prisma.digitalOrder?.update === "function") {
        await Promise.resolve(
          prisma.digitalOrder.update({ where: { id: input.orderId }, data: { deliveryUrl: portalUrl } })
        ).catch(() => {});
      }
      if (input.sendAccessEmail !== false) {
        await runInBackground(() =>
          Promise.resolve(
            sendCourseOrBundleAccessEmail({
              buyerEmail: input.buyerEmail,
              productTitle: input.productTitle,
              coursePortalUrl: portalUrl,
              bundleDeliverables: [],
            })
          ).catch(() => {})
        );
      }
      await Promise.resolve(
        enqueueWebhookEvent({
          creatorId: input.creatorId,
          event: "course.enrolled",
          payload: {
            orderId: input.orderId,
            productId: input.productId,
            productTitle: input.productTitle,
            productType: input.productType,
            buyerEmail: input.buyerEmail,
            portalUrl,
          },
        })
      ).catch(() => {});
    }
    return { deliveryUrl: portalUrl || input.existingDeliveryUrl || null, coursePortalUrl: portalUrl, bundleDeliverables: [], entitlementToken: null };
  }

  if (input.productType === "BUNDLE" && input.bundleProductIds?.length) {
    let bundleDeliverables: BundleDeliverableItem[] = [];
    let shouldEmail = input.sendAccessEmail !== false;
    if (input.preserveExistingEnrollment) {
      const preserved = await resolvePreservedBundleDeliverables(input);
      bundleDeliverables = preserved.deliverables;
      shouldEmail = shouldEmail && preserved.newlyProvisioned;
    } else {
      bundleDeliverables = await fulfillBundleDeliverables({
        creatorId: input.creatorId,
        bundleProductIds: input.bundleProductIds,
        buyerEmail: input.buyerEmail,
        orderId: input.orderId,
      }).catch(() => []);
    }
    const primaryUrl = resolvePrimaryCoursePortalUrl(null, bundleDeliverables);
    if (primaryUrl && (!input.preserveExistingEnrollment || !input.existingDeliveryUrl) && typeof prisma.digitalOrder?.update === "function") {
      await prisma.digitalOrder.update({ where: { id: input.orderId }, data: { deliveryUrl: primaryUrl } }).catch(() => {});
    }
    if (shouldEmail && bundleDeliverables.some((d) => (d.productType === "COURSE" || d.productType === "MEMBERSHIP") && d.accessUrl)) {
      await runInBackground(() =>
        sendCourseOrBundleAccessEmail({
          buyerEmail: input.buyerEmail,
          productTitle: input.productTitle,
          coursePortalUrl: null,
          bundleDeliverables,
        }).catch(() => {})
      );
    }
    return { deliveryUrl: primaryUrl || input.existingDeliveryUrl || null, coursePortalUrl: primaryUrl, bundleDeliverables, entitlementToken: null };
  }

  const resolved =
    resolveDigitalDeliveryUrl({
      productId: input.productId,
      buyerEmail: input.buyerEmail,
      productType: input.productType,
      vaultAssetKey: input.vaultAssetKey,
      fileUrl: input.fileUrl,
    }) ||
    input.existingDeliveryUrl ||
    null;
  return { deliveryUrl: resolved, coursePortalUrl: null, bundleDeliverables: [], entitlementToken: null };
}
