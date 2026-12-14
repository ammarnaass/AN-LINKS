import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import {
  getAffiliateLinksForUser,
  createAffiliateLink,
} from "@/features/affiliate/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getStudioApiCopy } from "@/shared/i18n/utils/studio-api-i18n";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";
import { resolveServiceErrorResponse } from "@/shared/lib/service-error";

export async function GET(req: NextRequest) {
  const locale = resolveApiLocale(req);
  const t = getStudioApiCopy(locale);
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
  }

  try {
    const links = await getAffiliateLinksForUser(session.user.id);
    return NextResponse.json({ success: true, links });
  } catch (error) {
    return safeApiErrorResponse(error, t.affCreateErr, 500, "Affiliate links GET error", locale);
  }
}

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const locale = resolveApiLocale(req);
  const t = getStudioApiCopy(locale);

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    if (
      typeof body.creatorUsername !== "string" ||
      !body.creatorUsername.trim() ||
      typeof body.affiliateCode !== "string" ||
      !body.affiliateCode.trim()
    ) {
      return NextResponse.json(
        { success: false, error: t.affCreateFieldsReq },
        { status: 400 }
      );
    }

    const link = await createAffiliateLink({
      affiliateUserId: session.user.id,
      creatorUsername: body.creatorUsername,
      affiliateCode: body.affiliateCode,
      targetType: body.targetType || "BIO",
      targetId: typeof body.targetId === "string" ? body.targetId.trim() || null : null,
      // customRate cannot be self-assigned by external affiliates
    });

    return NextResponse.json({ success: true, link }, { status: 201 });
  } catch (err: unknown) {
    const resolved = resolveServiceErrorResponse(err, locale, t.affCreateErr, 400);
    return safeApiErrorResponse(err, resolved.message, resolved.status, "Affiliate links POST error", locale);
  }
}
