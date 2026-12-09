import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/features/admin/server/admin.guard";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import {
  getAllAdminNotifications,
  createNotification,
} from "@/features/notifications/server/notification.service";
import { NotificationPayload } from "@/features/notifications/types/notification.types";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAdminApiCopy } from "@/shared/i18n/utils/admin-api-i18n";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const guard = await requireAdminSession(req);
  if (!guard.authorized) return guard.response;
  const t = getAdminApiCopy(resolveApiLocale(req));

  try {
    const notifications = await getAllAdminNotifications();
    return NextResponse.json({ success: true, notifications });
  } catch (error) {
    console.error("GET /api/admin/notifications error:", error);
    return NextResponse.json({ success: false, error: t.notifsFetchErr }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;

  const guard = await requireAdminSession(req);
  if (!guard.authorized) return guard.response;
  const t = getAdminApiCopy(resolveApiLocale(req));

  try {
    const body = (await req.json()) as NotificationPayload;

    if (!body.title || !body.title.trim()) {
      return NextResponse.json({ success: false, error: t.notifTitleReq }, { status: 400 });
    }
    if (!body.message || !body.message.trim()) {
      return NextResponse.json({ success: false, error: t.notifBodyReq }, { status: 400 });
    }

    const notification = await createNotification(body);
    return NextResponse.json({ success: true, notification }, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/notifications error:", error);
    return NextResponse.json({ success: false, error: t.notifCreateErr }, { status: 500 });
  }
}
