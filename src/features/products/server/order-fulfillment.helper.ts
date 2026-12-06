import { prisma } from "@/shared/db";
import { enqueueWebhookEvent } from "@/features/webhooks/server";
import {
  createEntitlementToken,
  resolveMediaEntitlementSecret,
} from "@/features/bio/services/gated-media.service";
import {
  hashEnrollmentToken,
  provisionCourseEnrollment,
} from "@/features/courses/server/course-enrollment.service";
import { runInBackground } from "@/shared/lib/background-task";
import { fulfillBundleDeliverables, type BundleDeliverableItem } from "./bundle-fulfillment.service";
import { resolveDigitalDeliveryUrl } from "./digital-vault.service";
import {
  resolvePrimaryCoursePortalUrl,
  sendCourseOrBundleAccessEmail,
} from "./order-access-email.helper";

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

function extractPortalToken(url: string | null | undefined): string | null {
  if (!url) return null;
  const match = url.match(/[?&]token=([^&]+)/);
  if (!match?.[1]) return null;
  try {
    return decodeURIComponent(match[1]).trim() || null;
  } catch {
    return match[1].trim() || null;
  }
}

async function resolveOrProvisionCourseAccess(params: {
  productId: string;
  buyerEmail: string;
  orderId: string;
  productType: string;
  existingDeliveryUrl?: string | null;
  preserveExisting?: boolean;
}): Promise<{ portalUrl: string | null; newlyProvisioned: boolean }> {
  const email = params.buyerEmail.trim().toLowerCase();
  if (params.preserveExisting && typeof prisma.courseEnrollment?.findUnique === "function") {
    const existing = await prisma.courseEnrollment
      .findUnique({
        where: { productId_buyerEmail: { productId: params.productId, buyerEmail: email } },
        select: { status: true, expiresAt: true, accessTokenHash: true, orderId: true },
      })
      .catch(() => null);
    const active =
      existing &&
      existing.status === "ACTIVE" &&
      (!existing.expiresAt || existing.expiresAt.getTime() > Date.now());
    if (active && params.existingDeliveryUrl) {
      const token = extractPortalToken(params.existingDeliveryUrl);
      if (
        (token && existing.accessTokenHash && existing.accessTokenHash === hashEnrollmentToken(token)) ||
        existing.orderId === params.orderId
      ) {
        return { portalUrl: params.existingDeliveryUrl, newlyProvisioned: false };
      }
    }
  }

  const enrolled = await provisionCourseEnrollment({
    productId: params.productId,
    buyerEmail: email,
    orderId: params.orderId,
    productType: params.productType,
  }).catch(() => null);
  return { portalUrl: enrolled?.portalUrl || null, newlyProvisioned: Boolean(enrolled?.portalUrl) };
}

async function resolvePreservedBundleDeliverables(
  input: FulfillOrderItemInput
): Promise<{ deliverables: BundleDeliverableItem[]; newlyProvisioned: boolean }> {
  const cleanIds = Array.from(new Set((input.bundleProductIds || []).map((id) => id.trim()).filter(Boolean)));
  if (cleanIds.length === 0 || typeof prisma.digitalProduct?.findMany !== "function") {
    return { deliverables: [], newlyProvisioned: false };
  }
  const childProducts = await prisma.digitalProduct.findMany({
    where: { id: { in: cleanIds }, creatorId: input.creatorId },
    select: { id: true, title: true, productType: true, vaultAssetKey: true, fileUrl: true },
  });
  const deliverables: BundleDeliverableItem[] = [];
  let newlyProvisioned = false;
  for (const child of childProducts) {
    if (child.productType === "COURSE" || child.productType === "MEMBERSHIP") {
      const matchingUrl = input.existingDeliveryUrl?.includes(child.id) ? input.existingDeliveryUrl : null;
      const res = await resolveOrProvisionCourseAccess({
        productId: child.id,
        buyerEmail: input.buyerEmail,
        orderId: input.orderId,
        productType: child.productType,
        existingDeliveryUrl: matchingUrl,
        preserveExisting: true,
      });
      if (res.newlyProvisioned) newlyProvisioned = true;
      deliverables.push({ productId: child.id, productTitle: child.title, productType: child.productType, accessUrl: res.portalUrl });
    } else {
      deliverables.push({
        productId: child.id,
        productTitle: child.title,
        productType: child.productType,
        accessUrl: resolveDigitalDeliveryUrl({
          productId: child.id,
          buyerEmail: input.buyerEmail,
          productType: child.productType,
          vaultAssetKey: child.vaultAssetKey,
          fileUrl: child.fileUrl,
        }),
      });
    }
  }
  return { deliverables, newlyProvisioned };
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
