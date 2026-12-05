import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import {
  getUserAutoDmRules,
  createAutoDmRule,
  deleteAutoDmRule,
} from "@/features/social-commerce/server/social-autodm.service";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: "غير مصرح لك بالوصول" }, { status: 401 });
  }

  const rules = await getUserAutoDmRules(session.user.id);
  return NextResponse.json({ success: true, rules });
}

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: "غير مصرح لك بالوصول" }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    if (body?.platform && body.platform !== "INSTAGRAM") {
      return NextResponse.json(
        {
          success: false,
          error: "الرد التلقائي متاح حالياً لمنصة Instagram فقط (TikTok و X غير مدعومتين حالياً)",
        },
        { status: 400 }
      );
    }
    const rule = await createAutoDmRule(session.user.id, body);
    return NextResponse.json({ success: true, rule }, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "فشل إنشاء قاعدة الرد التلقائي";
    return NextResponse.json(
      { success: false, error: message },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: "غير مصرح لك بالوصول" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const ruleId = searchParams.get("id");
  if (!ruleId) {
    return NextResponse.json({ success: false, error: "معرف القاعدة مطلوب" }, { status: 400 });
  }

  await deleteAutoDmRule(session.user.id, ruleId);
  return NextResponse.json({ success: true });
}
