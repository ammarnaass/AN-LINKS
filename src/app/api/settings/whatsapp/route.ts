import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { getCreatorWhatsappStatus, updateCreatorWhatsappStatus } from "@/features/settings/server";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getSettingsApiCopy } from "@/shared/i18n/utils/settings-api-i18n";

export async function GET(req: NextRequest) {
  const t = getSettingsApiCopy(resolveApiLocale(req));
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });

  try {
    const whatsappAlertsEnabled = await getCreatorWhatsappStatus(session.user.id);
    const configured = Boolean(process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() && process.env.WHATSAPP_ACCESS_TOKEN?.trim());
    return NextResponse.json({ success: true, whatsappAlertsEnabled, configured });
  } catch (error) {
    return safeApiErrorResponse(error, t.profileFetchErr, 500, "Settings whatsapp GET error");
  }
}

export async function PUT(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const t = getSettingsApiCopy(resolveApiLocale(req));

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });

  try {
    const body = await req.json().catch(() => ({}));
    const whatsappAlertsEnabled = await updateCreatorWhatsappStatus(
      session.user.id,
      session.user.name,
      Boolean(body?.whatsappAlertsEnabled)
    );
    return NextResponse.json({ success: true, whatsappAlertsEnabled });
  } catch (error) {
    return safeApiErrorResponse(error, t.profileUpdateErr, 500, "Settings whatsapp PUT error");
  }
}
