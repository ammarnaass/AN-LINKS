import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/features/admin/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { updateAdminPlanQuotas } from "@/features/admin/server";
import { UpsertQuotaInput } from "@/features/admin";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { safeCaughtErrorResponse } from "@/shared/lib/safe-api-error";
import { getAdminApiCopy } from "@/shared/i18n/utils/admin-api-i18n";

export async function PUT(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;

  const guard = await requireAdminSession(request);
  if (!guard.authorized) return guard.response;
  const t = getAdminApiCopy(resolveApiLocale(request));

  try {
    const body: UpsertQuotaInput = await request.json();
    if (!body || !body.planId) {
      return NextResponse.json(
        { success: false, error: t.quotaPlanIdReq },
        { status: 400 }
      );
    }

    const updated = await updateAdminPlanQuotas(body.planId, body, guard.user.id);
    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    return safeCaughtErrorResponse(error, t.adminOpErr, 400, "Admin quotas PUT error", resolveApiLocale(request));
  }
}
