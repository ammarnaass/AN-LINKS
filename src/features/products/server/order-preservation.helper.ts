import { prisma } from "@/shared/db";
import { hashEnrollmentToken, provisionCourseEnrollment } from "@/features/courses/server";
import { type BundleDeliverableItem } from "./bundle-fulfillment.service";
import { resolveDigitalDeliveryUrl } from "./digital-vault.service";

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

/** Preserve existing active course enrollment when re-fulfilling an order, or provision a fresh one. */
export async function resolveOrProvisionCourseAccess(params: {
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

/** Resolve bundle child items while preserving active enrollment links when re-claiming/capturing. */
export async function resolvePreservedBundleDeliverables(params: {
  creatorId: string;
  orderId: string;
  buyerEmail: string;
  bundleProductIds?: string[] | null;
  existingDeliveryUrl?: string | null;
}): Promise<{ deliverables: BundleDeliverableItem[]; newlyProvisioned: boolean }> {
  const cleanIds = Array.from(new Set((params.bundleProductIds || []).map((id) => id.trim()).filter(Boolean)));
  if (cleanIds.length === 0 || typeof prisma.digitalProduct?.findMany !== "function") {
    return { deliverables: [], newlyProvisioned: false };
  }
  const childProducts = await prisma.digitalProduct.findMany({
    where: { id: { in: cleanIds }, creatorId: params.creatorId },
    select: { id: true, title: true, productType: true, vaultAssetKey: true, fileUrl: true },
  });
  const deliverables: BundleDeliverableItem[] = [];
  let newlyProvisioned = false;
  for (const child of childProducts) {
    if (child.productType === "COURSE" || child.productType === "MEMBERSHIP") {
      const matchingUrl = params.existingDeliveryUrl?.includes(child.id) ? params.existingDeliveryUrl : null;
      const res = await resolveOrProvisionCourseAccess({
        productId: child.id,
        buyerEmail: params.buyerEmail,
        orderId: params.orderId,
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
          buyerEmail: params.buyerEmail,
          productType: child.productType,
          vaultAssetKey: child.vaultAssetKey,
          fileUrl: child.fileUrl,
        }),
      });
    }
  }
  return { deliverables, newlyProvisioned };
}
