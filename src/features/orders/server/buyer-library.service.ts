import crypto from "node:crypto";
import { prisma } from "@/shared/db";
import { resolveMediaEntitlementSecret } from "@/features/bio/services/gated-media.service";
import { resolveDigitalDeliveryUrl } from "@/features/products/server/digital-vault.service";
import { PAID_ORDER_STATUSES } from "@/features/orders/server/revenue-aggregation.helper";
import { sendTransactionalEmail } from "@/shared/lib/mailer";

export interface BuyerLibraryOrderItem {
  orderId: string;
  productId: string;
  productTitle: string;
  productType: string;
  amount: number;
  currency: string;
  createdAt: string;
  downloadUrl: string | null;
  receiptUrl: string;
}

/** Generates a 30-minute HMAC-SHA256 signed magic token for a buyer's email library. */
export function createBuyerLibraryToken(email: string, ttlSeconds = 1800): string {
  const cleanEmail = email.trim().toLowerCase();
  const payload = Buffer.from(
    JSON.stringify({
      e: cleanEmail,
      exp: Math.floor(Date.now() / 1000) + ttlSeconds,
    })
  ).toString("base64url");

  const sig = crypto
    .createHmac("sha256", resolveMediaEntitlementSecret())
    .update(`library:${payload}`)
    .digest("base64url");

  return `${payload}.${sig}`;
}

/** Verifies an HMAC-signed buyer library token and returns the authenticated email. */
export function verifyBuyerLibraryToken(
  token: string | null | undefined
): { valid: boolean; email?: string } {
  if (!token || !token.includes(".")) return { valid: false };
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return { valid: false };

  const expectedSig = crypto
    .createHmac("sha256", resolveMediaEntitlementSecret())
    .update(`library:${payload}`)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { valid: false };
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!parsed?.e || typeof parsed.exp !== "number" || Math.floor(Date.now() / 1000) > parsed.exp) {
      return { valid: false };
    }
    return { valid: true, email: String(parsed.e) };
  } catch {
    return { valid: false };
  }
}

/** Sends a passwordless recovery link to the buyer's email if paid orders exist. */
export async function sendBuyerLibraryRecoveryEmail(email: string, baseUrl: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  const count = await prisma.digitalOrder.count({
    where: {
      buyerEmail: cleanEmail,
      status: { in: [...PAID_ORDER_STATUSES] },
      ...(process.env.NODE_ENV === "production" ? { isSandbox: false } : {}),
    },
  });
  if (count === 0) return;

  const token = createBuyerLibraryToken(cleanEmail);
  const accessUrl = `${baseUrl.replace(/\/$/, "")}/library?token=${encodeURIComponent(token)}`;

  await sendTransactionalEmail({
    to: cleanEmail,
    subject: "رابط استعادة مكتبة مشترياتك | AN LINKS",
    html: `<div dir="rtl" style="font-family:sans-serif;line-height:1.8">
      <h2>مكتبة مشترياتك الرقمية</h2>
      <p>يمكنك استعراض جميع ملفاتك ودوراتك وفواتيرك الضريبية عبر الرابط المؤقت التالي (صالح لمدة 30 دقيقة):</p>
      <p><a href="${accessUrl}" style="display:inline-block;padding:12px 24px;background:#4edea3;color:#090d16;border-radius:10px;text-decoration:none;font-weight:bold">فتح مكتبة المشتريات</a></p>
    </div>`,
  });
}

/** Lists all paid digital orders for a verified buyer email with refreshed signed vault & receipt links. */
export async function getBuyerPurchasedOrders(
  email: string,
  libraryToken?: string
): Promise<BuyerLibraryOrderItem[]> {
  const cleanEmail = email.trim().toLowerCase();
  const receiptToken = libraryToken?.trim() || createBuyerLibraryToken(cleanEmail);
  const orders = await prisma.digitalOrder.findMany({
    where: {
      buyerEmail: cleanEmail,
      status: { in: [...PAID_ORDER_STATUSES] },
      ...(process.env.NODE_ENV === "production" ? { isSandbox: false } : {}),
    },
    include: {
      product: {
        select: {
          title: true,
          productType: true,
          vaultAssetKey: true,
          fileUrl: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return orders.map((o) => {
    const productType = o.product?.productType || "DIGITAL";
    const resolved = o.product
      ? resolveDigitalDeliveryUrl({
          productId: o.productId,
          buyerEmail: cleanEmail,
          productType,
          vaultAssetKey: o.product.vaultAssetKey,
          fileUrl: o.product.fileUrl,
        })
      : null;

    // Preserve signed/stored deliveryUrl for digital/course orders, never expose raw fileUrl for LOCKED_MEDIA
    const downloadUrl =
      productType === "LOCKED_MEDIA"
        ? resolved
        : resolved || o.deliveryUrl || null;

    return {
      orderId: o.id,
      productId: o.productId,
      productTitle: o.product?.title || "منتج رقمي",
      productType,
      amount: o.amount,
      currency: o.currency,
      createdAt: o.createdAt.toISOString(),
      downloadUrl,
      receiptUrl: `/api/orders/${encodeURIComponent(o.id)}/receipt?token=${encodeURIComponent(receiptToken)}`,
    };
  });
}
