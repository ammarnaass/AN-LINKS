import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { getCreatorAiSettingsWithQuota, saveCreatorAiSettings } from "@/features/settings/server";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getSettingsApiCopy } from "@/shared/i18n/utils/settings-api-i18n";

export async function GET(req: NextRequest) {
  const locale = resolveApiLocale(req);
  const t = getSettingsApiCopy(locale);
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });

    const payload = await getCreatorAiSettingsWithQuota(session.user.id, session.user.role, locale);
    return NextResponse.json({ success: true, ...payload });
  } catch (error) {
    return safeApiErrorResponse(error, t.aiFetchErr, 500, "Settings AI GET error");
  }
}

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const t = getSettingsApiCopy(resolveApiLocale(req));

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const saved = await saveCreatorAiSettings(session.user.id, session.user.name, body);
    if (!saved.ok) return NextResponse.json({ success: false, error: saved.error }, { status: 400 });

    return NextResponse.json({ success: true, data: saved.data, message: t.aiSavedOk });
  } catch (error) {
    return safeApiErrorResponse(error, t.aiSaveErr, 500, "Settings AI POST error");
  }
}
