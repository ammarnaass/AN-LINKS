import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/features/admin/server/admin.guard";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import {
  getAdminPlatforms,
  createPlatform,
} from "@/features/admin/server/admin-links.service";
import { PlatformUpsertInput } from "@/features/admin/types/admin.types";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAdminApiCopy } from "@/shared/i18n/utils/admin-api-i18n";

export async function GET(request: NextRequest) {
  const guard = await requireAdminSession(request);
  if (!guard.authorized) return guard.response;
  const t = getAdminApiCopy(resolveApiLocale(request));

  try {
    const platforms = await getAdminPlatforms();
    return NextResponse.json({ success: true, platforms });
  } catch (error) {
    console.error("Admin platforms GET error:", error);
    return NextResponse.json(
      { success: false, error: t.platformsFetchErr },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;

  const guard = await requireAdminSession(request);
  if (!guard.authorized) return guard.response;
  const t = getAdminApiCopy(resolveApiLocale(request));

  try {
    const body: PlatformUpsertInput = await request.json();

    if (!body.slug?.trim() || !body.nameAr?.trim() || !body.nameEn?.trim()) {
      return NextResponse.json(
        { success: false, error: t.platformFieldsReq },
        { status: 400 }
      );
    }

    const platform = await createPlatform(body);
    return NextResponse.json({ success: true, platform }, { status: 201 });
  } catch (error) {
    console.error("Admin platform POST error:", error);
    const message = error instanceof Error ? error.message : t.adminOpErr;
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}

