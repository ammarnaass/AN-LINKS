import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/features/admin/server/admin.guard";
import { getAllPlatformSessions } from "@/features/auth/server/session.service";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAdminApiCopy } from "@/shared/i18n/utils/admin-api-i18n";

export async function GET(request: NextRequest) {
  const guard = await requireAdminSession(request);
  if (!guard.authorized) return guard.response;
  const t = getAdminApiCopy(resolveApiLocale(request));

  try {
    const sessions = await getAllPlatformSessions();
    return NextResponse.json({ success: true, sessions }, { status: 200 });
  } catch (error) {
    console.error("Admin sessions fetch error:", error);
    return NextResponse.json({ success: false, error: t.sessionsFetchErr }, { status: 500 });
  }
}

