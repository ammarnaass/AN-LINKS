import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { deleteOrArchiveCreatorProduct, updateCreatorDigitalProduct } from "@/features/products/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getCommerceExtraApiCopy } from "@/shared/i18n/utils/commerce-extra-api-i18n";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;
  const t = getCommerceExtraApiCopy(resolveApiLocale(request));

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });

    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const result = await updateCreatorDigitalProduct({ id, creatorId: session.user.id, body, copy: t });
    return NextResponse.json(result.body, { status: result.status });
  } catch (error) {
    console.error("Update product error:", error);
    return NextResponse.json({ success: false, error: t.productUpdateErr }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;
  const t = getCommerceExtraApiCopy(resolveApiLocale(request));

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });

    const { id } = await params;
    const result = await deleteOrArchiveCreatorProduct({ id, creatorId: session.user.id, copy: t });
    return NextResponse.json(result.body, { status: result.status });
  } catch (error) {
    console.error("Delete product error:", error);
    return NextResponse.json({ success: false, error: t.productDeleteErr }, { status: 500 });
  }
}
