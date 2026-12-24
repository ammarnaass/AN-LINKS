import { NextRequest, NextResponse } from "next/server";
import {
  deleteAdminPlan,
  PlanMutationError,
  requireAdminSession,
  upsertAdminPlan,
} from "@/features/admin/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import type { UpsertPlanInput } from "@/features/admin";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { safeCaughtErrorResponse } from "@/shared/lib/safe-api-error";
import { getAdminApiCopy } from "@/shared/i18n/utils/admin-api-i18n";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function PUT(request: NextRequest, { params }: RouteParams) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;

  const guard = await requireAdminSession(request);
  if (!guard.authorized) return guard.response;
  const locale = resolveApiLocale(request);
  const t = getAdminApiCopy(locale);

  const { id } = await params;
  if (!id || !id.trim()) {
    return NextResponse.json({ success: false, error: t.invalidRequest }, { status: 400 });
  }

  try {
    const body = (await request.json().catch(() => null)) as UpsertPlanInput | null;
    if (!body) {
      return NextResponse.json({ success: false, error: t.invalidRequest }, { status: 400 });
    }
    body.id = id;

    const plan = await upsertAdminPlan(body, guard.user.id);
    return NextResponse.json({ success: true, data: plan });
  } catch (error) {
    if (error instanceof PlanMutationError) {
      return NextResponse.json({ success: false, error: error.message }, { status: error.status });
    }
    return safeCaughtErrorResponse(error, t.adminOpErr, 400, "Admin plan PUT error", locale);
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;

  const guard = await requireAdminSession(request);
  if (!guard.authorized) return guard.response;
  const locale = resolveApiLocale(request);
  const t = getAdminApiCopy(locale);

  const { id } = await params;
  if (!id || !id.trim()) {
    return NextResponse.json({ success: false, error: t.invalidRequest }, { status: 400 });
  }

  try {
    const result = await deleteAdminPlan(id, guard.user.id);
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    if (error instanceof PlanMutationError) {
      return NextResponse.json({ success: false, error: error.message }, { status: error.status });
    }
    return safeCaughtErrorResponse(error, t.adminOpErr, 400, "Admin plan DELETE error", locale);
  }
}
