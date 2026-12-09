import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/shared/db";
import { PlatformDTO } from "@/features/links/types/links.types";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getStudioApiCopy } from "@/shared/i18n/utils/studio-api-i18n";

export async function GET(req: NextRequest) {
  const t = getStudioApiCopy(resolveApiLocale(req));
  try {
    const platforms = await prisma.platform.findMany({
      where: { isEnabled: true },
      orderBy: { sortOrder: "asc" },
    });

    const mapped: PlatformDTO[] = platforms.map((p) => ({
      id: p.id,
      slug: p.slug,
      nameAr: p.nameAr,
      nameEn: p.nameEn,
      category: p.category,
      defaultIcon: p.defaultIcon,
      brandColor: p.brandColor,
      domainPattern: p.domainPattern,
      urlPlaceholder: p.urlPlaceholder,
      isEnabled: p.isEnabled,
      isVerified: p.isVerified,
      sortOrder: p.sortOrder,
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
    }));

    return NextResponse.json({ success: true, platforms: mapped });
  } catch (error) {
    console.error("Public platforms fetch error:", error);
    return NextResponse.json({ success: false, error: t.platformsFetchErr }, { status: 500 });
  }
}

