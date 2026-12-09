import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/features/admin/server/admin.guard";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import {
  updateNotification,
  deleteNotification,
} from "@/features/notifications/server/notification.service";
import { NotificationPayload } from "@/features/notifications/types/notification.types";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAdminApiCopy } from "@/shared/i18n/utils/admin-api-i18n";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function PUT(req: NextRequest, { params }: RouteParams) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;

  const guard = await requireAdminSession(req);
  if (!guard.authorized) return guard.response;
  const t = getAdminApiCopy(resolveApiLocale(req));

  try {
    const { id } = await params;
    if (!id) {
      return NextResponse.json({ success: false, error: t.idRequired }, { status: 400 });
    }

    const body = (await req.json()) as Partial<NotificationPayload>;
    const updated = await updateNotification(id, body);
    return NextResponse.json({ success: true, notification: updated });
  } catch (error) {
    console.error("PUT /api/admin/notifications/[id] error:", error);
    return NextResponse.json({ success: false, error: t.notifUpdateErr }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: RouteParams) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;

  const guard = await requireAdminSession(req);
  if (!guard.authorized) return guard.response;
  const t = getAdminApiCopy(resolveApiLocale(req));

  try {
    const { id } = await params;
    if (!id) {
      return NextResponse.json({ success: false, error: t.idRequired }, { status: 400 });
    }

    await deleteNotification(id);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/admin/notifications/[id] error:", error);
    return NextResponse.json({ success: false, error: t.notifDeleteErr }, { status: 500 });
  }
}
