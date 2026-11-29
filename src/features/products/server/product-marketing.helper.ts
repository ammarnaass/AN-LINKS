import type { PrismaClient } from "@prisma/client";

export interface ProductMarketingFields {
  isOrderBumpActive?: boolean;
  orderBumpProductId?: string | null;
  bumpPrice?: number | null;
  bumpHeadline?: string | null;
  bumpDescription?: string | null;
  isScarcityActive?: boolean;
  flashSalePrice?: number | null;
  flashSaleEndsAt?: Date | null;
  stockLimit?: number | null;
  pppEnabled?: boolean;
}

/**
 * Extracts and validates optional Order Bump & Scarcity fields from product API payloads.
 */
export function extractProductMarketingData(
  body: Record<string, unknown>,
  forPatch = false
): ProductMarketingFields {
  const out: ProductMarketingFields = {};

  if (typeof body.isOrderBumpActive === "boolean") {
    out.isOrderBumpActive = body.isOrderBumpActive;
  }
  if (typeof body.orderBumpProductId === "string" || body.orderBumpProductId === null) {
    out.orderBumpProductId = typeof body.orderBumpProductId === "string" ? body.orderBumpProductId.trim() || null : null;
  }
  if (body.bumpPrice !== undefined) {
    const bp = Number(body.bumpPrice);
    out.bumpPrice = Number.isFinite(bp) && bp > 0 ? Number(bp.toFixed(2)) : null;
  }
  if (typeof body.bumpHeadline === "string" || body.bumpHeadline === null) {
    out.bumpHeadline = typeof body.bumpHeadline === "string" ? body.bumpHeadline.trim() || null : null;
  }
  if (typeof body.bumpDescription === "string" || body.bumpDescription === null) {
    out.bumpDescription = typeof body.bumpDescription === "string" ? body.bumpDescription.trim() || null : null;
  }

  if (typeof body.isScarcityActive === "boolean") {
    out.isScarcityActive = body.isScarcityActive;
  }
  if (body.flashSalePrice !== undefined) {
    const fp = Number(body.flashSalePrice);
    out.flashSalePrice = Number.isFinite(fp) && fp > 0 ? Number(fp.toFixed(2)) : null;
  }
  if (body.flashSaleEndsAt !== undefined) {
    if (!body.flashSaleEndsAt) {
      out.flashSaleEndsAt = null;
    } else {
      const parsed = new Date(String(body.flashSaleEndsAt));
      if (!Number.isNaN(parsed.getTime())) out.flashSaleEndsAt = parsed;
    }
  }
  if (body.stockLimit !== undefined) {
    const sl = Number(body.stockLimit);
    out.stockLimit = Number.isInteger(sl) && sl > 0 ? sl : null;
  }
  if (typeof body.pppEnabled === "boolean") {
    out.pppEnabled = body.pppEnabled;
  }

  if (!forPatch) {
    return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== undefined));
  }
  return out;
}

/**
 * Verifies all referenced bundle and order-bump product IDs belong to the active creator.
 */
export async function validateOwnedProductReferences(
  db: Pick<PrismaClient, "digitalProduct">,
  creatorId: string,
  bundleProductIds: string[],
  orderBumpProductId?: string | null
): Promise<{ valid: boolean; error?: string }> {
  const refs = Array.from(
    new Set([
      ...bundleProductIds.map((id) => id.trim()).filter(Boolean),
      ...(orderBumpProductId ? [orderBumpProductId.trim()] : []),
    ])
  );
  if (refs.length === 0) return { valid: true };

  const owned = await db.digitalProduct.findMany({
    where: { id: { in: refs }, creatorId },
    select: { id: true },
  });
  if (!Array.isArray(owned)) return { valid: true };
  if (owned.length !== refs.length) {
    return { valid: false, error: "أحد المنتجات المرتبطة غير موجود أو لا تملك صلاحية ربطه" };
  }
  return { valid: true };
}
