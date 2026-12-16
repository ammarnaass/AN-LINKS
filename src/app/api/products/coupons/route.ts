import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import {
  createCreatorCoupon,
  deleteCreatorCoupon,
  listCreatorCoupons,
} from "@/features/products/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { safeApiErrorResponse, safeCaughtErrorResponse } from "@/shared/lib/safe-api-error";
import { getCommerceExtraApiCopy } from "@/shared/i18n/utils/commerce-extra-api-i18n";

export async function GET(req: NextRequest) {
  const locale = resolveApiLocale(req);
  const t = getCommerceExtraApiCopy(locale);
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
  }
  try {
    const coupons = await listCreatorCoupons(session.user.id);
    return NextResponse.json({ success: true, coupons });
  } catch (error) {
    return safeApiErrorResponse(error, t.productsFetchErr, 500, "Products coupons GET error", locale);
  }
}

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const locale = resolveApiLocale(req);
  const t = getCommerceExtraApiCopy(locale);

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
  }

  try {
    const body = await req.json();
    const coupon = await createCreatorCoupon({
      creatorId: session.user.id,
      code: String(body.code || ""),
      discountType: body.discountType === "FIXED" ? "FIXED" : "PERCENT",
      discountValue: Number(body.discountValue),
      currency: typeof body.currency === "string" && body.currency ? body.currency : null,
      productId: typeof body.productId === "string" && body.productId ? body.productId : null,
      maxUses: body.maxUses ? Number(body.maxUses) : null,
      expiresAt: typeof body.expiresAt === "string" && body.expiresAt ? body.expiresAt : null,
    });
    return NextResponse.json({ success: true, coupon });
  } catch (err: unknown) {
    return safeCaughtErrorResponse(err, t.couponCreateErr, 400, "Products coupon POST error", locale);
  }
}

export async function DELETE(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const locale = resolveApiLocale(req);
  const t = getCommerceExtraApiCopy(locale);

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
  }
  const id = req.nextUrl.searchParams.get("id") || "";
  if (!id) {
    return NextResponse.json({ success: false, error: t.couponIdReq }, { status: 400 });
  }
  try {
    await deleteCreatorCoupon(session.user.id, id);
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return safeCaughtErrorResponse(err, t.couponDeleteErr, 400, "Products coupon DELETE error", locale);
  }
}
