import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { createCreatorDigitalProduct, listCreatorProducts } from "@/features/products/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getCommerceExtraApiCopy } from "@/shared/i18n/utils/commerce-extra-api-i18n";

/** Lists and creates Digital Products / Tip Jar items for the authenticated creator. */
export async function GET(request: NextRequest) {
  const t = getCommerceExtraApiCopy(resolveApiLocale(request));
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });

    const products = await listCreatorProducts(session.user.id);
    return NextResponse.json({ success: true, products });
  } catch (error) {
    console.error("Fetch products error:", error);
    return NextResponse.json({ success: false, error: t.productsFetchErr }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;
  const t = getCommerceExtraApiCopy(resolveApiLocale(request));

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const result = await createCreatorDigitalProduct({ creatorId: session.user.id, body, copy: t });
    return NextResponse.json(result.body, { status: result.status });
  } catch (error) {
    console.error("Create digital product error:", error);
    return NextResponse.json({ success: false, error: t.productCreateErr }, { status: 500 });
  }
}
