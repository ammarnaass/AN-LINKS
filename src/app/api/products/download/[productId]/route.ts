import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/shared/db";
import {
  readDigitalVaultFile,
  verifySignedDownloadToken,
} from "@/features/products/server/digital-vault.service";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ productId: string }> }
) {
  const { productId } = await params;
  const token = req.nextUrl.searchParams.get("token");

  const check = verifySignedDownloadToken(token, productId);
  if (!check.valid) {
    return NextResponse.json(
      { success: false, error: "رابط التحميل غير صالح أو منتهي الصلاحية" },
      { status: 403 }
    );
  }

  const product = await prisma.digitalProduct.findUnique({
    where: { id: productId },
    select: { vaultAssetKey: true, vaultFileName: true, vaultContentType: true, fileUrl: true },
  });

  if (!product) {
    return NextResponse.json({ success: false, error: "المنتج غير موجود" }, { status: 404 });
  }

  if (!product.vaultAssetKey) {
    if (product.fileUrl) {
      return NextResponse.redirect(product.fileUrl);
    }
    return NextResponse.json({ success: false, error: "لا يوجد ملف مرفق لهذا المنتج" }, { status: 404 });
  }

  const buffer = await readDigitalVaultFile(product.vaultAssetKey);
  if (!buffer) {
    return NextResponse.json({ success: false, error: "تعذر الوصول للملف من الخزنة" }, { status: 404 });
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
    },
  });
}
