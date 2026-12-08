import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/shared/db";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import {
  resolveMediaEntitlementSecret,
  verifyEntitlementToken,
} from "@/features/bio/services/gated-media.service";
import { createSignedDownloadUrl } from "@/features/products/server/digital-vault.service";
import { PAID_ORDER_STATUSES } from "@/features/orders/server/revenue-aggregation.helper";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";

export async function POST(req: NextRequest) {
  const limited = await enforceRateLimitAsync(req, "bio_unlock_media", {
    maxAttempts: 25,
    windowMs: 15 * 60 * 1000,
  });
  if (limited) return limited;

  const t = getPublicApiCopy(resolveApiLocale(req));
  try {
    const body = await req.json().catch(() => ({}));
    const { productId, token, orderId, email } = body;

    if (!productId) {
      return NextResponse.json({ success: false, error: t.mediaIdReq }, { status: 400 });
    }

    const product = await prisma.digitalProduct.findUnique({
      where: { id: productId },
      select: {
        id: true,
        title: true,
        fileUrl: true,
        vaultAssetKey: true,
        productType: true,
        price: true,
        currency: true,
      },
    });

    if (!product) {
      return NextResponse.json({ success: false, error: t.mediaMissing }, { status: 404 });
    }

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
            OR: [
              { productId },
              { product: { productType: "BUNDLE", bundleProductIds: { has: productId } } },
            ],
          },
          select: { id: true },
        });

        if (!activeOrder) {
          return NextResponse.json(
            { success: false, unlocked: false, error: "ORDER_REFUNDED_OR_INACTIVE" },
            { status: 403 }
          );
        }

        const mediaUrl = product.vaultAssetKey
          ? createSignedDownloadUrl(product.id, verified.buyerEmail)
          : product.fileUrl;
        return NextResponse.json({
          success: true,
          unlocked: true,
          title: product.title,
          mediaUrl,
        });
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
        const mediaUrl = product.vaultAssetKey
          ? createSignedDownloadUrl(product.id, cleanEmail)
          : product.fileUrl;
        return NextResponse.json({
          success: true,
          unlocked: true,
          title: product.title,
          mediaUrl,
        });
      }
    }

    return NextResponse.json(
      { success: false, unlocked: false, error: t.accessTokenInvalid },
      { status: 403 }
    );
  } catch (error: unknown) {
    console.error("Unlock media error:", error);
    return NextResponse.json({ success: false, error: t.accessVerifyErr }, { status: 500 });
  }
}
