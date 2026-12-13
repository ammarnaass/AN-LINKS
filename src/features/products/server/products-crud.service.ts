import { prisma } from "@/shared/db";
import { sanitizeUrl } from "@/shared/utils/url-sanitizer";
import { extractProductMarketingData, validateOwnedProductReferences } from "./product-marketing.helper";

/** List digital products owned by creator ordered newest-first. */
export async function listCreatorProducts(creatorId: string) {
  return prisma.digitalProduct.findMany({ where: { creatorId }, orderBy: { createdAt: "desc" } });
}

/** Validate and create a new digital product / tip / lead magnet / bundle for creator. */
export async function createCreatorDigitalProduct(params: {
  creatorId: string;
  body: Record<string, unknown>;
  copy: Record<string, string>;
}): Promise<{ status: number; body: Record<string, unknown> }> {
  const { creatorId, body, copy } = params;
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const description = typeof body.description === "string" ? body.description.trim() : null;
  const price = Number(body.price);
  const currency = typeof body.currency === "string" ? body.currency.trim().toUpperCase() : "SAR";
  const allowedTypes = new Set(["DIGITAL", "TIP", "LOCKED_MEDIA", "COURSE", "MEMBERSHIP", "LEAD_MAGNET", "BUNDLE"]);
  const productType = typeof body.productType === "string" && allowedTypes.has(body.productType) ? body.productType : "DIGITAL";
  const rawFileUrl = typeof body.fileUrl === "string" ? body.fileUrl.trim() : "";

  const bundleProductIds =
    productType === "BUNDLE" && Array.isArray(body.bundleProductIds)
      ? Array.from(new Set<string>(body.bundleProductIds.filter((x: unknown): x is string => typeof x === "string" && x.trim().length > 0).map((x) => x.trim()))).slice(0, 15)
      : [];

  if (!title || title.length < 2) return { status: 400, body: { success: false, error: copy.productTitleReq } };

  const allowsFree = productType === "LEAD_MAGNET" || productType === "COURSE" || productType === "BUNDLE";
  const effectivePrice = productType === "LEAD_MAGNET" ? 0 : price;
  if (!Number.isFinite(effectivePrice) || (!allowsFree && effectivePrice <= 0) || effectivePrice < 0 || effectivePrice > 100000) {
    return { status: 400, body: { success: false, error: copy.priceGreaterZero } };
  }
  if (productType === "BUNDLE" && bundleProductIds.length < 2) {
    return { status: 400, body: { success: false, error: copy.bundleMinTwo } };
  }

  let cleanFileUrl: string | null = null;
  if ((productType === "DIGITAL" || productType === "LOCKED_MEDIA" || productType === "LEAD_MAGNET") && rawFileUrl) {
    const check = sanitizeUrl(rawFileUrl);
    if (!check.valid || !check.normalizedUrl) return { status: 400, body: { success: false, error: check.error || copy.invalidFileUrl } };
    cleanFileUrl = check.normalizedUrl;
  }

  const marketingFields = extractProductMarketingData(body, false);
  const ownershipCheck = await validateOwnedProductReferences(prisma, creatorId, bundleProductIds, marketingFields.orderBumpProductId, currency);
  if (!ownershipCheck.valid) return { status: 403, body: { success: false, error: ownershipCheck.error } };

  const vaultAssetKey = typeof body.vaultAssetKey === "string" && body.vaultAssetKey.trim() ? body.vaultAssetKey.trim() : null;
  if (vaultAssetKey && (!vaultAssetKey.startsWith(`vault/${creatorId}/`) || vaultAssetKey.includes(".."))) {
    return { status: 403, body: { success: false, error: copy.vaultForbidden } };
  }

  const product = await prisma.digitalProduct.create({
    data: {
      creatorId,
      title,
      description,
      price: Number(effectivePrice.toFixed(2)),
      currency,
      productType,
      bundleProductIds,
      fileUrl: cleanFileUrl,
      vaultAssetKey,
      vaultFileName: typeof body.vaultFileName === "string" && body.vaultFileName.trim() ? body.vaultFileName.trim() : null,
      vaultContentType: typeof body.vaultContentType === "string" && body.vaultContentType.trim() ? body.vaultContentType.trim() : null,
      isActive: true,
      ...marketingFields,
    },
  });
  return { status: 201, body: { success: true, product } };
}

/** Update an owned digital product with price, URL, and bump ownership validation. */
export async function updateCreatorDigitalProduct(params: {
  id: string;
  creatorId: string;
  body: Record<string, unknown>;
  copy: Record<string, string>;
}): Promise<{ status: number; body: Record<string, unknown> }> {
  const { id, creatorId, body, copy } = params;
  const existing = await prisma.digitalProduct.findFirst({ where: { id, creatorId } });
  if (!existing) return { status: 404, body: { success: false, error: copy.productNotFound } };

  if (typeof body.price !== "undefined") {
    const numericPrice = Number(body.price);
    const allowsFree = existing.productType === "LEAD_MAGNET" || existing.productType === "COURSE" || existing.productType === "BUNDLE";
    if (!Number.isFinite(numericPrice) || (!allowsFree && numericPrice <= 0) || numericPrice < 0 || numericPrice > 100000) {
      return { status: 400, body: { success: false, error: copy.priceGreaterZero } };
    }
  }

  let nextFileUrl: string | null | undefined;
  if (typeof body.fileUrl !== "undefined") {
    if (!body.fileUrl || !String(body.fileUrl).trim()) nextFileUrl = null;
    else {
      const checked = sanitizeUrl(String(body.fileUrl));
      if (!checked.valid || !checked.normalizedUrl) return { status: 400, body: { success: false, error: checked.error || copy.invalidFileUrl } };
      nextFileUrl = checked.normalizedUrl;
    }
  }

  const marketingFields = extractProductMarketingData(body, true);
  if (marketingFields.orderBumpProductId && marketingFields.orderBumpProductId === id) {
    return { status: 400, body: { success: false, error: copy.selfBumpForbidden } };
  }

  const ownershipCheck = await validateOwnedProductReferences(prisma, creatorId, [], marketingFields.orderBumpProductId, existing.currency);
  if (!ownershipCheck.valid) return { status: 403, body: { success: false, error: ownershipCheck.error } };

  const product = await prisma.digitalProduct.update({
    where: { id },
    data: {
      ...(typeof body.isActive === "boolean" ? { isActive: body.isActive } : {}),
      ...(typeof body.title === "string" && body.title.trim() ? { title: body.title.trim() } : {}),
      ...(typeof body.description === "string" ? { description: body.description.trim() || null } : {}),
      ...(typeof body.price !== "undefined" && existing.productType !== "LEAD_MAGNET" ? { price: Number(Number(body.price).toFixed(2)) } : {}),
      ...(nextFileUrl !== undefined ? { fileUrl: nextFileUrl } : {}),
      ...marketingFields,
    },
  });
  return { status: 200, body: { success: true, product } };
}

/** Archive product if linked to orders/enrollments/certificates, otherwise delete it cleanly. */
export async function deleteOrArchiveCreatorProduct(params: {
  id: string;
  creatorId: string;
  copy: Record<string, string>;
}): Promise<{ status: number; body: Record<string, unknown> }> {
  const { id, creatorId, copy } = params;
  const existing = await prisma.digitalProduct.findFirst({
    where: { id, creatorId },
    include: { _count: { select: { orders: true, enrollments: true, certificates: true } } },
  });
  if (!existing) return { status: 404, body: { success: false, error: copy.productNotFound } };

  const hasProtectedRecords = existing._count.orders > 0 || existing._count.enrollments > 0 || existing._count.certificates > 0;
  if (hasProtectedRecords) {
    await prisma.digitalProduct.update({ where: { id }, data: { isActive: false } });
    return { status: 200, body: { success: true, id, archived: true, message: copy.productArchivedMsg } };
  }

  await prisma.digitalProduct.delete({ where: { id } });
  return { status: 200, body: { success: true, id, deleted: true } };
}

/** Load active digital product owned by an active creator storefront username for coupon validation. */
export async function findActiveStorefrontProductForCoupon(username: string, productId: string) {
  const creator = await prisma.user.findUnique({
    where: { username: username.toLowerCase().trim() },
    select: { id: true, isSuspended: true },
  });
  if (!creator || creator.isSuspended) return { creator: null, product: null };

  const product = await prisma.digitalProduct.findFirst({
    where: { id: productId, creatorId: creator.id, isActive: true },
  });
  return { creator, product };
}

/** Look up creator username and WhatsApp preference for abandoned checkout recovery. */
export async function findCreatorRecoverySettings(creatorId: string) {
  return prisma.user.findUnique({
    where: { id: creatorId },
    select: { username: true, profile: { select: { whatsappAlertsEnabled: true } } },
  });
}
