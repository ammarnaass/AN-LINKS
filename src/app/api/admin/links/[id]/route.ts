import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/features/admin/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { updateAdminLink } from "@/features/admin/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { safeCaughtErrorResponse } from "@/shared/lib/safe-api-error";
import { getAdminApiCopy } from "@/shared/i18n/utils/admin-api-i18n";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;

  const guard = await requireAdminSession(request);
  if (!guard.authorized) return guard.response;
  const t = getAdminApiCopy(resolveApiLocale(request));

  try {
    const { id } = await params;
    const body: { isActive?: boolean; isPinned?: boolean; isArchived?: boolean } =
      await request.json();

    const link = await updateAdminLink(id, body);
    return NextResponse.json({ success: true, link });
  } catch (error) {
    return safeCaughtErrorResponse(error, t.adminOpErr, 400, "Admin link PATCH error", resolveApiLocale(request));
  }
}

