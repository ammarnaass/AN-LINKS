import { prisma } from "@/shared/db";
import { PAID_ORDER_STATUSES } from "@/shared/lib/revenue-aggregation";
import { resolveMediaEntitlementSecret, verifyEntitlementToken } from "@/features/bio/server";
import {
  createDigitalVaultPresignedDownloadUrl,
  createSignedDownloadUrl,
  readDigitalVaultFile,
  verifySignedDownloadToken,
} from "./digital-vault.service";

export type VaultDownloadOutcome =
  | { kind: "error"; status: number; error: string }
  | { kind: "redirect"; url: URL | string; secureHeaders?: boolean }
  | { kind: "buffer"; buffer: Buffer; fileName: string; asciiFallback: string; contentType: string };

/** Verify signed download token against paid order & resolve redirect or file buffer. */
export async function resolveAuthorizedVaultDownload(params: {
  productId: string;
  token: string | null;
  reqOrigin: string;
  copy: { downloadInvalidToken: string; downloadNoPaidOrder: string; productMissing: string; downloadNoFile: string; downloadVaultErr: string };
}): Promise<VaultDownloadOutcome> {
  const { productId, token, reqOrigin, copy } = params;
  const check = verifySignedDownloadToken(token, productId);
  if (!check.valid || !check.buyerEmail) {
    return { kind: "error", status: 403, error: copy.downloadInvalidToken };
  }

  const paidOrder = await prisma.digitalOrder.findFirst({
    where: {
      buyerEmail: check.buyerEmail.toLowerCase().trim(),
      status: { in: [...PAID_ORDER_STATUSES] },
      ...(process.env.NODE_ENV === "production" ? { isSandbox: false } : {}),
      OR: [{ productId }, { product: { productType: "BUNDLE", bundleProductIds: { has: productId } } }],
    },
    select: { id: true },
  });
  if (!paidOrder) return { kind: "error", status: 403, error: copy.downloadNoPaidOrder };

  const product = await prisma.digitalProduct.findUnique({
    where: { id: productId },
    select: { vaultAssetKey: true, vaultFileName: true, vaultContentType: true, fileUrl: true },
  });
  if (!product) return { kind: "error", status: 404, error: copy.productMissing };

  if (!product.vaultAssetKey) {
    if (product.fileUrl) {
      const rawUrl = product.fileUrl.trim();
      if (rawUrl.startsWith("/")) {
        const target = new URL(rawUrl, reqOrigin);
        if (target.pathname.endsWith("/guide") && token) target.searchParams.set("token", token);
        return { kind: "redirect", url: target };
      }
      try {
        const parsed = new URL(rawUrl);
        if (parsed.protocol === "http:" || parsed.protocol === "https:") return { kind: "redirect", url: parsed };
      } catch {
        // Malformed URL falls through to 404
      }
    }
    return { kind: "error", status: 404, error: copy.downloadNoFile };
  }

  const presignedDownloadUrl = createDigitalVaultPresignedDownloadUrl({
    objectKey: product.vaultAssetKey,
    fileName: product.vaultFileName,
    contentType: product.vaultContentType,
  });
  if (presignedDownloadUrl) {
    return { kind: "redirect", url: presignedDownloadUrl, secureHeaders: true };
  }

  const buffer = await readDigitalVaultFile(product.vaultAssetKey);
  if (!buffer) return { kind: "error", status: 404, error: copy.downloadVaultErr };

  const fileName = product.vaultFileName || "download.bin";
  const asciiFallback = fileName.replace(/[^\x20-\x7E]/g, "_").replace(/["\\]/g, "_") || "download.bin";
  return { kind: "buffer", buffer, fileName, asciiFallback, contentType: product.vaultContentType || "application/octet-stream" };
}

/** Verify ownership or signed buyer order for sandboxed HTML digital guide access. */
export async function resolveAuthorizedProductGuide(params: {
  id: string;
  sessionUserId: string | undefined;
  sessionRole: string | undefined;
  token: string | null;
  copy: { guideUnavailable: string; forbidden: string; guideAuthReq: string; guideNoPaidOrder: string };
}): Promise<{ ok: true; aiBlueprint: unknown; creatorUsername: string } | { ok: false; status: number; error: string }> {
  const { id, sessionUserId, sessionRole, token, copy } = params;
  const product = await prisma.digitalProduct.findUnique({
    where: { id },
    select: { id: true, creatorId: true, title: true, isActive: true, aiBlueprint: true },
  });
  if (!product || !product.aiBlueprint) return { ok: false, status: 404, error: copy.guideUnavailable };

  const isCreatorOrAdmin = Boolean(sessionUserId) && (sessionUserId === product.creatorId || sessionRole === "ADMIN");
  if (!isCreatorOrAdmin) {
    if (!product.isActive) return { ok: false, status: 403, error: copy.forbidden };
    const check = verifySignedDownloadToken(token, id);
    if (!check.valid || !check.buyerEmail) return { ok: false, status: 403, error: copy.guideAuthReq };

    const paidOrder = await prisma.digitalOrder.findFirst({
      where: {
        buyerEmail: check.buyerEmail.toLowerCase().trim(),
        status: { in: [...PAID_ORDER_STATUSES] },
        ...(process.env.NODE_ENV === "production" ? { isSandbox: false } : {}),
        OR: [{ productId: id }, { product: { productType: "BUNDLE", bundleProductIds: { has: id } } }],
      },
      select: { id: true },
    });
    if (!paidOrder) return { ok: false, status: 403, error: copy.guideNoPaidOrder };
  }

  const creator = product.creatorId
    ? await prisma.user.findUnique({ where: { id: product.creatorId }, select: { username: true } })
    : null;
  return { ok: true, aiBlueprint: product.aiBlueprint, creatorUsername: creator?.username || "creator" };
}

/** Verify buyer entitlement token or orderId+email receipt to unlock digital or vault media access. */
export async function unlockDigitalMediaAccess(params: {
  productId: string;
  token?: string;
  orderId?: string;
  email?: string;
  copy: { mediaMissing: string; accessTokenInvalid: string };
}): Promise<{ status: number; body: Record<string, unknown> }> {
  const { productId, token, orderId, email, copy } = params;
  const product = await prisma.digitalProduct.findUnique({
    where: { id: productId },
    select: { id: true, title: true, fileUrl: true, vaultAssetKey: true, productType: true, price: true, currency: true },
  });
  if (!product) return { status: 404, body: { success: false, error: copy.mediaMissing } };

  const secret = resolveMediaEntitlementSecret();
  if (token) {
    const verified = verifyEntitlementToken(token, secret);
    if (verified.valid && verified.productId === productId && verified.buyerEmail) {
      const cleanBuyerEmail = verified.buyerEmail.toLowerCase().trim();
      const activeOrder = await prisma.digitalOrder.findFirst({
        where: {
          buyerEmail: cleanBuyerEmail,
          status: { in: [...PAID_ORDER_STATUSES] },
          ...(process.env.NODE_ENV === "production" ? { isSandbox: false } : {}),
          OR: [{ productId }, { product: { productType: "BUNDLE", bundleProductIds: { has: productId } } }],
        },
        select: { id: true },
      });
      if (!activeOrder) return { status: 403, body: { success: false, unlocked: false, error: "ORDER_REFUNDED_OR_INACTIVE" } };

      const mediaUrl = product.vaultAssetKey ? createSignedDownloadUrl(product.id, verified.buyerEmail) : product.fileUrl;
      return { status: 200, body: { success: true, unlocked: true, title: product.title, mediaUrl } };
    }
  }

  if (orderId && email) {
    const cleanEmail = String(email).toLowerCase().trim();
    const order = await prisma.digitalOrder.findFirst({
      where: {
        id: orderId,
        productId,
        buyerEmail: cleanEmail,
        status: { in: [...PAID_ORDER_STATUSES] },
        ...(process.env.NODE_ENV === "production" ? { isSandbox: false } : {}),
      },
      select: { id: true },
    });
    if (order) {
      const mediaUrl = product.vaultAssetKey ? createSignedDownloadUrl(product.id, cleanEmail) : product.fileUrl;
      return { status: 200, body: { success: true, unlocked: true, title: product.title, mediaUrl } };
    }
  }

  return { status: 403, body: { success: false, unlocked: false, error: copy.accessTokenInvalid } };
}
