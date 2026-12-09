import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/features/admin/server/admin.guard";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import {
  getAdminGateways,
  updateAdminGateway,
} from "@/features/admin/server/admin-financials.service";
import { UpdateGatewayInput } from "@/features/admin/types/admin.types";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAdminApiCopy } from "@/shared/i18n/utils/admin-api-i18n";

export async function GET(request: NextRequest) {
  const guard = await requireAdminSession(request);
  if (!guard.authorized) return guard.response;
  const t = getAdminApiCopy(resolveApiLocale(request));

  try {
    const data = await getAdminGateways();
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return safeApiErrorResponse(error, t.gatewaysFetchErr, 500, "Admin gateways GET error");
  }
}

export async function PUT(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;

  const guard = await requireAdminSession(request);
  if (!guard.authorized) return guard.response;
  const t = getAdminApiCopy(resolveApiLocale(request));

  try {
    const body: UpdateGatewayInput = await request.json();
    if (!body || !body.id) {
      return NextResponse.json(
        { success: false, error: t.gatewayIdReq },
        { status: 400 }
      );
    }

    const updated = await updateAdminGateway(body.id, body, guard.user.id);
    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : t.adminOpErr;
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
