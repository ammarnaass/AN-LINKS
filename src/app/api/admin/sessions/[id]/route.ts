import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/features/admin/server/admin.guard";
import { adminRevokeSession } from "@/features/auth/server/session.service";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAdminApiCopy } from "@/shared/i18n/utils/admin-api-i18n";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;

  const guard = await requireAdminSession(request);
  if (!guard.authorized) return guard.response;
  const t = getAdminApiCopy(resolveApiLocale(request));

  try {
    const { id } = await params;
    const revoked = await adminRevokeSession(id);

    if (!revoked) {
      return NextResponse.json({ success: false, error: t.sessionNotFound }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: t.sessionRevokedByAdmin, id });
  } catch (error) {
    console.error("Admin revoke session error:", error);
    return NextResponse.json({ success: false, error: t.sessionRevokeErr }, { status: 500 });
  }
}

