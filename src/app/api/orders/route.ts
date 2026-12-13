import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { getCreatorOrdersAndStats } from "@/features/orders/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getCommerceExtraApiCopy } from "@/shared/i18n/utils/commerce-extra-api-i18n";

export async function GET(request: NextRequest) {
  const locale = resolveApiLocale(request);
  const t = getCommerceExtraApiCopy(locale);
  const defaultProductTitle =
    locale === "en" ? "Digital Product" : locale === "fr" ? "Produit numérique" : "منتج رقمي";
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const { orders, stats } = await getCreatorOrdersAndStats({
      creatorId: session.user.id,
      defaultProductTitle,
    });
    return NextResponse.json({ success: true, orders, stats });
  } catch (err) {
    console.error("GET /api/orders error:", err);
    return NextResponse.json({ success: false, error: t.ordersFetchErr }, { status: 500 });
  }
}
