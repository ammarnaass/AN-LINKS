import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession, executeAccountDeletion } from "@/features/admin/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAdminApiCopy } from "@/shared/i18n/utils/admin-api-i18n";

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;

  const guard = await requireAdminSession(request);
  if (!guard.authorized) return guard.response;
  const t = getAdminApiCopy(resolveApiLocale(request));

  try {
    const { id } = await params;
    const res = await executeAccountDeletion(id, guard.user.id);
    if (!res.ok) {
      return NextResponse.json({ success: false, error: res.error }, { status: res.status });
    }
    return NextResponse.json({ success: true, deletedUsername: res.deletedUsername }, { status: 200 });
  } catch (error) {
    return safeApiErrorResponse(error, t.adminOpErr, 500, "Admin user delete error");
  }
}
