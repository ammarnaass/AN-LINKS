import { NextRequest, NextResponse } from "next/server";
import { getServerAuthStatus } from "@/features/auth/server/session-guard";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { assertSafeWebhookUrl } from "@/features/webhooks/validators/webhooks.validator";
import { prisma } from "@/shared/db";
import {
  registerPushSubscription,
  removePushSubscription,
} from "@/features/notifications/server/web-push.service";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getStudioApiCopy } from "@/shared/i18n/utils/studio-api-i18n";

export async function GET(req: NextRequest) {
  const t = getStudioApiCopy(resolveApiLocale(req));
  const auth = await getServerAuthStatus();
  if (!auth.isAuthenticated || !auth.user?.id) {
    return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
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
  const t = getStudioApiCopy(resolveApiLocale(req));

  const auth = await getServerAuthStatus();
  if (!auth.isAuthenticated || !auth.user?.id) {
    return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ success: false, error: t.invalidPayload }, { status: 400 });
    }
    if (!body.endpoint || !body.keys) {
      return NextResponse.json(
        { success: false, error: t.pushSubIncomplete },
        { status: 400 }
      );
    }

    const endpoint = typeof body.endpoint === "string" ? body.endpoint.trim() : "";
    if (!endpoint.startsWith("https://")) {
      return NextResponse.json(
        { success: false, error: t.pushHttpsReq },
        { status: 400 }
      );
    }
    const ssrfCheck = await assertSafeWebhookUrl(endpoint);
    if (!ssrfCheck.ok) {
      return NextResponse.json(
        { success: false, error: ssrfCheck.error || t.pushBlocked },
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
    const message = err instanceof Error ? err.message : t.invalidRequest;
    return NextResponse.json(
      { success: false, error: message },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const t = getStudioApiCopy(resolveApiLocale(req));

  const auth = await getServerAuthStatus();
  if (!auth.isAuthenticated || !auth.user?.id) {
    return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const endpoint = searchParams.get("endpoint");
    if (!endpoint) {
      return NextResponse.json(
        { success: false, error: t.pushEndpointReq },
        { status: 400 }
      );
    }

    await removePushSubscription(endpoint, auth.user.id);
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : t.invalidRequest;
    return NextResponse.json(
      { success: false, error: message },
      { status: 400 }
    );
  }
}
