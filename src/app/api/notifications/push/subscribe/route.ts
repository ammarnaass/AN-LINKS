import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { prisma } from "@/shared/db";
import {
  registerPushSubscription,
  removePushSubscription,
} from "@/features/notifications/server/web-push.service";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
  }

  const count = await prisma.webPushSubscription.count({
    where: { userId: session.user.id },
  });
  const vapidPublicKey =
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() ||
    process.env.VAPID_PUBLIC_KEY?.trim() ||
    null;

  return NextResponse.json({
    success: true,
    vapidPublicKey,
    hasSubscription: count > 0,
    devicesCount: count,
  });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    if (!body.endpoint || !body.keys) {
      return NextResponse.json(
        { success: false, error: "بيانات الاشتراك غير مكتملة" },
        { status: 400 }
      );
    }

    const sub = await registerPushSubscription({
      userId: session.user.id,
      endpoint: body.endpoint,
      keys: body.keys,
      userAgent: req.headers.get("user-agent") || undefined,
    });

    return NextResponse.json({ success: true, subscriptionId: sub.id });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "فشل تسجيل اشتراك الإشعارات" },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const endpoint = searchParams.get("endpoint");
    if (!endpoint) {
      return NextResponse.json(
        { success: false, error: "رابط الاشتراك endpoint مطلوب" },
        { status: 400 }
      );
    }

    await removePushSubscription(endpoint, session.user.id);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "فشل إلغاء الاشتراك" },
      { status: 400 }
    );
  }
}
