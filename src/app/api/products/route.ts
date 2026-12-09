import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { prisma } from "@/shared/db";
import { sanitizeUrl } from "@/shared/utils/url-sanitizer";
import { extractProductMarketingData, validateOwnedProductReferences } from "@/features/products/server/product-marketing.helper";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getCommerceExtraApiCopy } from "@/shared/i18n/utils/commerce-extra-api-i18n";

/**
 * Lists and creates Digital Products / Tip Jar items for the authenticated creator.
 */
export async function GET(request: NextRequest) {
  const t = getCommerceExtraApiCopy(resolveApiLocale(request));
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const products = await prisma.digitalProduct.findMany({
      where: { creatorId: session.user.id },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ success: true, products });
  } catch (error) {
    console.error("Fetch products error:", error);
    return NextResponse.json(
      { success: false, error: t.productsFetchErr },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;
  const t = getCommerceExtraApiCopy(resolveApiLocale(request));

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const description = typeof body.description === "string" ? body.description.trim() : null;
    const price = Number(body.price);
    const currency = typeof body.currency === "string" ? body.currency.trim().toUpperCase() : "SAR";
    const allowedTypes = new Set(["DIGITAL", "TIP", "LOCKED_MEDIA", "COURSE", "MEMBERSHIP", "LEAD_MAGNET", "BUNDLE"]);
    const productType = allowedTypes.has(body.productType) ? body.productType : "DIGITAL";
    const rawFileUrl = typeof body.fileUrl === "string" ? body.fileUrl.trim() : "";
    const bundleProductIds =
      productType === "BUNDLE" && Array.isArray(body.bundleProductIds)
        ? Array.from(
            new Set<string>(
              body.bundleProductIds
                .filter((x: unknown): x is string => typeof x === "string" && x.trim().length > 0)
                .map((x: string) => x.trim())
            )
          ).slice(0, 15)
        : [];

    if (!title || title.length < 2) {
      return NextResponse.json({ success: false, error: t.productTitleReq }, { status: 400 });
    }

    const allowsFree = productType === "LEAD_MAGNET" || productType === "COURSE" || productType === "BUNDLE";
    const effectivePrice = productType === "LEAD_MAGNET" ? 0 : price;
    if (!Number.isFinite(effectivePrice) || (!allowsFree && effectivePrice <= 0) || effectivePrice < 0 || effectivePrice > 100000) {
      return NextResponse.json({ success: false, error: t.priceGreaterZero }, { status: 400 });
    }

    if (productType === "BUNDLE" && bundleProductIds.length < 2) {
      return NextResponse.json({ success: false, error: t.bundleMinTwo }, { status: 400 });
    }

    let cleanFileUrl: string | null = null;
    if ((productType === "DIGITAL" || productType === "LOCKED_MEDIA" || productType === "LEAD_MAGNET") && rawFileUrl) {
      const check = sanitizeUrl(rawFileUrl);
      if (!check.valid || !check.normalizedUrl) {
        return NextResponse.json({ success: false, error: check.error || t.invalidFileUrl }, { status: 400 });
      }
      cleanFileUrl = check.normalizedUrl;
    }

    const marketingFields = extractProductMarketingData(body, false);

    const ownershipCheck = await validateOwnedProductReferences(
      prisma,
      session.user.id,
      bundleProductIds,
      marketingFields.orderBumpProductId,
      currency
    );
    if (!ownershipCheck.valid) {
      return NextResponse.json({ success: false, error: ownershipCheck.error }, { status: 403 });
    }

    const vaultAssetKey = typeof body.vaultAssetKey === "string" && body.vaultAssetKey.trim() ? body.vaultAssetKey.trim() : null;
    if (
      vaultAssetKey &&
      (!vaultAssetKey.startsWith(`vault/${session.user.id}/`) || vaultAssetKey.includes(".."))
    ) {
      return NextResponse.json({ success: false, error: t.vaultForbidden }, { status: 403 });
    }
    const vaultFileName = typeof body.vaultFileName === "string" && body.vaultFileName.trim() ? body.vaultFileName.trim() : null;
    const vaultContentType = typeof body.vaultContentType === "string" && body.vaultContentType.trim() ? body.vaultContentType.trim() : null;

    const product = await prisma.digitalProduct.create({
      data: {
        creatorId: session.user.id,
        title,
        description,
        price: Number(effectivePrice.toFixed(2)),
        currency,
        productType,
        bundleProductIds,
        fileUrl: cleanFileUrl,
        vaultAssetKey,
        vaultFileName,
        vaultContentType,
        isActive: true,
        ...marketingFields,
      },
    });

    return NextResponse.json({ success: true, product }, { status: 201 });
  } catch (error) {
    console.error("Create digital product error:", error);
    return NextResponse.json(
      { success: false, error: t.productCreateErr },
      { status: 500 }
    );
  }
}
