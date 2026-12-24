import { NextRequest, NextResponse } from "next/server";
import {
  getAdminPlans,
  PlanMutationError,
  requireAdminSession,
  upsertAdminPlan,
} from "@/features/admin/server";
import { safeApiErrorResponse, safeCaughtErrorResponse } from "@/shared/lib/safe-api-error";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import type { UpsertPlanInput } from "@/features/admin";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAdminApiCopy } from "@/shared/i18n/utils/admin-api-i18n";

export async function GET(request: NextRequest) {
  const guard = await requireAdminSession(request);
  if (!guard.authorized) return guard.response;
  const t = getAdminApiCopy(resolveApiLocale(request));

  try {
    const data = await getAdminPlans();
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return safeApiErrorResponse(error, t.plansFetchErr, 500, "Admin plans GET error");
  }
}

export async function POST(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;

  const guard = await requireAdminSession(request);
  if (!guard.authorized) return guard.response;
  const locale = resolveApiLocale(request);
  const t = getAdminApiCopy(locale);

  try {
    const body = (await request.json().catch(() => null)) as UpsertPlanInput | null;
    if (!body || !body.slug || !body.nameAr || !body.nameEn) {
      return NextResponse.json({ success: false, error: t.planFieldsReq }, { status: 400 });
    }

    const plan = await upsertAdminPlan(body, guard.user.id);
    return NextResponse.json({ success: true, data: plan }, { status: 201 });
  } catch (error) {
    if (error instanceof PlanMutationError) {
      return NextResponse.json({ success: false, error: error.message }, { status: error.status });
    }
    return safeCaughtErrorResponse(error, t.adminOpErr, 400, "Admin plans POST error", locale);
  }
}
