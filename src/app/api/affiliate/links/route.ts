import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import {
  getAffiliateLinksForUser,
  createAffiliateLink,
} from "@/features/affiliate/server/creator-affiliate.service";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
  }

  const links = await getAffiliateLinksForUser(session.user.id);
  return NextResponse.json({ success: true, links });
}

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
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
        { success: false, error: "اسم صانع المحتوى وكود الإحالة مطلوبان" },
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
    const msg = err instanceof Error ? err.message : "فشل إنشاء رابط الإحالة";
    return NextResponse.json({ success: false, error: msg }, { status: 400 });
  }
}
