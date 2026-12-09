import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/features/admin/server/admin.guard";
import { toggleUserRole } from "@/features/admin/services/admin.service";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAdminApiCopy } from "@/shared/i18n/utils/admin-api-i18n";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;

  const guard = await requireAdminSession(request);
  if (!guard.authorized) return guard.response;
  const t = getAdminApiCopy(resolveApiLocale(request));

  const { id } = await params;
  try {
    const body = await request.json();
    if (body.role !== "ADMIN" && body.role !== "USER") {
      return NextResponse.json(
        { success: false, error: t.roleInvalid },
        { status: 400 }
      );
    }

    const res = await toggleUserRole(id, body.role, guard.user.id);
    if (!res.ok) {
      return NextResponse.json({ success: false, error: res.error }, { status: res.status });
    }

    return NextResponse.json(
      {
        success: true,
        message: body.role === "ADMIN" ? t.userPromoted : t.userDemoted,
        user: res.user,
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json({ success: false, error: t.invalidRequest }, { status: 400 });
  }
}
