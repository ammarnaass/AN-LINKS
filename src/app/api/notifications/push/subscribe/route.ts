import { NextRequest, NextResponse } from "next/server";
import { getServerAuthStatus } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import {
  getUserPushSubscriptionCount,
  registerPushSubscriptionForRequest,
  removePushSubscription,
} from "@/features/notifications/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { safeApiErrorResponse, safeCaughtErrorResponse } from "@/shared/lib/safe-api-error";
import { getStudioApiCopy } from "@/shared/i18n/utils/studio-api-i18n";

export async function GET(req: NextRequest) {
  const locale = resolveApiLocale(req);
  const t = getStudioApiCopy(locale);
  const auth = await getServerAuthStatus();
  if (!auth.isAuthenticated || !auth.user?.id) {
    return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
  }

  try {
    const count = await getUserPushSubscriptionCount(auth.user.id);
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
  } catch (error) {
    return safeApiErrorResponse(error, t.invalidRequest, 500, "Push subscribe GET error", locale);
  }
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
    const outcome = await registerPushSubscriptionForRequest({
      userId: auth.user.id,
      body,
      userAgent: req.headers.get("user-agent") || undefined,
      t,
    });
    return NextResponse.json(outcome.payload, { status: outcome.status });
  } catch (err: unknown) {
    return safeCaughtErrorResponse(err, t.invalidRequest, 400, "Push subscribe error", resolveApiLocale(req));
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
    return safeCaughtErrorResponse(err, t.invalidRequest, 400, "Push subscribe error", resolveApiLocale(req));
  }
}
