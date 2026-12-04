import { NextRequest, NextResponse } from "next/server";
import { getServerAuthStatus } from "@/features/auth/server/session-guard";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { assertSafeWebhookUrl } from "@/features/webhooks/validators/webhooks.validator";
import { prisma } from "@/shared/db";
import {
  registerPushSubscription,
  removePushSubscription,
} from "@/features/notifications/server/web-push.service";

export async function GET() {
  const auth = await getServerAuthStatus();
  if (!auth.isAuthenticated || !auth.user?.id) {
    return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
  }

  const count = await prisma.webPushSubscription.count({
    where: { userId: auth.user.id },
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
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;

  const auth = await getServerAuthStatus();
  if (!auth.isAuthenticated || !auth.user?.id) {
    return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ success: false, error: "صيغة البيانات غير صالحة" }, { status: 400 });
    }
    if (!body.endpoint || !body.keys) {
      return NextResponse.json(
        { success: false, error: "بيانات الاشتراك غير مكتملة" },
        { status: 400 }
      );
    }

    const endpoint = typeof body.endpoint === "string" ? body.endpoint.trim() : "";
    if (!endpoint.startsWith("https://")) {
      return NextResponse.json(
        { success: false, error: "يجب أن يستخدم رابط الإشعارات بروتوكول HTTPS" },
        { status: 400 }
      );
    }
    const ssrfCheck = await assertSafeWebhookUrl(endpoint);
    if (!ssrfCheck.ok) {
      return NextResponse.json(
        { success: false, error: ssrfCheck.error || "رابط الاشتراك محظور لأسباب أمنية" },
        { status: 400 }
      );
    }

    const sub = await registerPushSubscription({
      userId: auth.user.id,
      endpoint,
      keys: body.keys,
      userAgent: req.headers.get("user-agent") || undefined,
    });

    return NextResponse.json({ success: true, subscriptionId: sub.id });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "فشل تسجيل اشتراك الإشعارات";
    return NextResponse.json(
      { success: false, error: message },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;

  const auth = await getServerAuthStatus();
  if (!auth.isAuthenticated || !auth.user?.id) {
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

    await removePushSubscription(endpoint, auth.user.id);
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "فشل إلغاء الاشتراك";
    return NextResponse.json(
      { success: false, error: message },
      { status: 400 }
    );
  }
}
