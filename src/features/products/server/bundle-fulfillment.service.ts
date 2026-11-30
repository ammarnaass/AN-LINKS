import { prisma } from "@/shared/db";
import { resolveDigitalDeliveryUrl } from "./digital-vault.service";
import { provisionCourseEnrollment } from "@/features/courses/server/course-enrollment.service";

export interface BundleDeliverableItem {
  productId: string;
  productTitle: string;
  productType: string;
  accessUrl: string | null;
}

/**
 * Resolves and provisions every product included in a BUNDLE purchase.
 * Issues signed vault download links for digital assets and provisions LMS enrollments for courses.
 */
export async function fulfillBundleDeliverables(params: {
  creatorId: string;
  bundleProductIds: string[];
  buyerEmail: string;
  orderId: string;
}): Promise<BundleDeliverableItem[]> {
  const cleanIds = Array.from(
    new Set(params.bundleProductIds.map((id) => id.trim()).filter(Boolean))
  );
  if (cleanIds.length === 0) return [];

  const childProducts = await prisma.digitalProduct.findMany({
    where: {
      id: { in: cleanIds },
      creatorId: params.creatorId,
    },
    select: {
      id: true,
      title: true,
      productType: true,
      vaultAssetKey: true,
      fileUrl: true,
    },
  });

  const deliverables: BundleDeliverableItem[] = [];

  for (const child of childProducts) {
    if (child.productType === "COURSE" || child.productType === "MEMBERSHIP") {
      const enrolled = await provisionCourseEnrollment({
        productId: child.id,
        buyerEmail: params.buyerEmail,
        orderId: params.orderId,
        productType: child.productType,
      }).catch(() => null);

      deliverables.push({
        productId: child.id,
        productTitle: child.title,
        productType: child.productType,
        accessUrl: enrolled?.portalUrl || null,
      });
    } else {
      const accessUrl = resolveDigitalDeliveryUrl({
        productId: child.id,
        buyerEmail: params.buyerEmail,
        productType: child.productType,
        vaultAssetKey: child.vaultAssetKey,
        fileUrl: child.fileUrl,
      });

      deliverables.push({
        productId: child.id,
        productTitle: child.title,
        productType: child.productType,
        accessUrl,
      });
    }
  }

  return deliverables;
}
