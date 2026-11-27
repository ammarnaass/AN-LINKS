import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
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
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    if (!body.creatorUsername || !body.affiliateCode) {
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
      targetId: body.targetId || null,
      customRate: body.customRate ? Number(body.customRate) : undefined,
    });

    return NextResponse.json({ success: true, link }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "فشل إنشاء رابط الإحالة" },
      { status: 400 }
    );
  }
}
