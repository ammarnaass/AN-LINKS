import crypto from "node:crypto";
import { resolveMediaEntitlementSecret } from "./media-entitlement-secret";

export function createSignedDownloadToken(params: {
  productId: string;
  buyerEmail: string;
  ttlSeconds?: number;
}): string {
  const secret = resolveMediaEntitlementSecret();
  const ttl = typeof params.ttlSeconds === "number" ? params.ttlSeconds : 7 * 24 * 3600;
  const payload = Buffer.from(
    JSON.stringify({
      p: params.productId,
      e: params.buyerEmail.trim().toLowerCase(),
      exp: Math.floor(Date.now() / 1000) + ttl,
    })
  ).toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySignedDownloadToken(
  token: string | null | undefined,
  expectedProductId: string
): { valid: boolean; productId?: string; buyerEmail?: string } {
  if (!token || !token.includes(".")) return { valid: false };
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return { valid: false };

  const expectedSig = crypto
    .createHmac("sha256", resolveMediaEntitlementSecret())
    .update(payload)
    .digest("base64url");

  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false };
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      p?: string;
      e?: string;
      exp?: number;
    };
    if (!parsed.p || parsed.p !== expectedProductId || !parsed.exp) return { valid: false };
    if (parsed.exp < Math.floor(Date.now() / 1000)) return { valid: false };
    return { valid: true, productId: parsed.p, buyerEmail: parsed.e };
  } catch {
    return { valid: false };
  }
}

export function createSignedDownloadUrl(productId: string, buyerEmail: string): string {
  const token = createSignedDownloadToken({ productId, buyerEmail });
  return `/api/products/download/${encodeURIComponent(productId)}?token=${encodeURIComponent(token)}`;
}

export function createSignedGuideUrl(productId: string, buyerEmail: string): string {
  const token = createSignedDownloadToken({ productId, buyerEmail });
  return `/api/products/${encodeURIComponent(productId)}/guide?token=${encodeURIComponent(token)}`;
}

export function resolveDigitalDeliveryUrl(params: {
  productId: string;
  buyerEmail: string;
  productType?: string | null;
  vaultAssetKey?: string | null;
  fileUrl?: string | null;
}): string | null {
  if (params.productType === "LOCKED_MEDIA") return null;
  if (params.vaultAssetKey) return createSignedDownloadUrl(params.productId, params.buyerEmail);
  const rawUrl = params.fileUrl?.trim() || "";
  if (
    rawUrl === `/api/products/${params.productId}/guide` ||
    rawUrl.startsWith(`/api/products/${params.productId}/guide?`)
  ) {
    return createSignedGuideUrl(params.productId, params.buyerEmail);
  }
  return rawUrl || null;
}
