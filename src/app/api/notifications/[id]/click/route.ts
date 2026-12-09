import { NextRequest, NextResponse } from "next/server";
import { incrementNotificationClick } from "@/features/notifications/server/notification.service";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getStudioApiCopy } from "@/shared/i18n/utils/studio-api-i18n";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function POST(req: NextRequest, { params }: RouteParams) {
  const limited = await enforceRateLimitAsync(req, "notif-click", {
    maxAttempts: 30,
    windowMs: 60_000,
  });
  if (limited) return limited;
  const t = getStudioApiCopy(resolveApiLocale(req));

  try {
    const { id } = await params;
    if (!id) {
      return NextResponse.json({ success: false, error: t.idRequired }, { status: 400 });
    }

    await incrementNotificationClick(id);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("POST /api/notifications/[id]/click error:", error);
    return NextResponse.json({ success: false, error: t.notifClickErr }, { status: 500 });
  }
}
