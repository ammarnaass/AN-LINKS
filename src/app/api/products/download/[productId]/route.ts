import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/shared/db";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import {
  createDigitalVaultPresignedDownloadUrl,
  readDigitalVaultFile,
  verifySignedDownloadToken,
} from "@/features/products/server/digital-vault.service";
import { PAID_ORDER_STATUSES } from "@/features/orders/server/revenue-aggregation.helper";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ productId: string }> }
) {
  const limited = await enforceRateLimitAsync(req, "product_vault_download", {
    maxAttempts: 40,
    windowMs: 60 * 1000,
  });
  if (limited) return limited;

  const t = getPublicApiCopy(resolveApiLocale(req));
  try {
    const { productId } = await params;
    const token = req.nextUrl.searchParams.get("token");

    const check = verifySignedDownloadToken(token, productId);
    if (!check.valid || !check.buyerEmail) {
      return NextResponse.json(
        { success: false, error: t.downloadInvalidToken },
        { status: 403 }
      );
    }

    const paidOrder = await prisma.digitalOrder.findFirst({
      where: {
        buyerEmail: check.buyerEmail.toLowerCase().trim(),
        status: { in: [...PAID_ORDER_STATUSES] },
        ...(process.env.NODE_ENV === "production" ? { isSandbox: false } : {}),
        OR: [
          { productId },
          { product: { productType: "BUNDLE", bundleProductIds: { has: productId } } },
        ],
      },
      select: { id: true },
    });

    if (!paidOrder) {
      return NextResponse.json(
        { success: false, error: t.downloadNoPaidOrder },
        { status: 403 }
      );
    }

    const product = await prisma.digitalProduct.findUnique({
      where: { id: productId },
      select: { vaultAssetKey: true, vaultFileName: true, vaultContentType: true, fileUrl: true },
    });

    if (!product) {
      return NextResponse.json({ success: false, error: t.productMissing }, { status: 404 });
    }

    if (!product.vaultAssetKey) {
      if (product.fileUrl) {
        const rawUrl = product.fileUrl.trim();
        if (rawUrl.startsWith("/")) {
          const target = new URL(rawUrl, req.nextUrl.origin);
          if (target.pathname.endsWith("/guide") && token) {
            target.searchParams.set("token", token);
          }
          return NextResponse.redirect(target);
        }
        try {
          const parsed = new URL(rawUrl);
          if (parsed.protocol === "http:" || parsed.protocol === "https:") {
            return NextResponse.redirect(parsed);
          }
        } catch {
          // Fall through to 404 below for malformed fileUrl
        }
      }
      return NextResponse.json({ success: false, error: t.downloadNoFile }, { status: 404 });
    }

    const presignedDownloadUrl = createDigitalVaultPresignedDownloadUrl({
      objectKey: product.vaultAssetKey,
      fileName: product.vaultFileName,
      contentType: product.vaultContentType,
    });
    if (presignedDownloadUrl) {
      return NextResponse.redirect(presignedDownloadUrl, {
        status: 302,
        headers: {
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    const buffer = await readDigitalVaultFile(product.vaultAssetKey);
    if (!buffer) {
      return NextResponse.json({ success: false, error: t.downloadVaultErr }, { status: 404 });
    }

    const fileName = product.vaultFileName || "download.bin";
    const asciiFallback = fileName.replace(/[^\x20-\x7E]/g, "_").replace(/["\\]/g, "_") || "download.bin";
    const contentType = product.vaultContentType || "application/octet-stream";

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Vault download error:", error);
    return NextResponse.json({ success: false, error: t.downloadErr }, { status: 500 });
  }
}
