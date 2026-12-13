import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import {
  getCreatorNewsletterSettings,
  updateCreatorNewsletterSettings,
} from "@/features/settings/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getSettingsApiCopy } from "@/shared/i18n/utils/settings-api-i18n";

export async function GET(request: NextRequest) {
  const t = getSettingsApiCopy(resolveApiLocale(request));
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }
    const newsletter = await getCreatorNewsletterSettings(session.user.id);
    return NextResponse.json({ success: true, newsletter });
  } catch (error) {
    console.error("Fetch newsletter settings error:", error);
    return NextResponse.json({ success: false, error: t.newsletterFetchErr }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;
  const t = getSettingsApiCopy(resolveApiLocale(request));

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }
    const body = await request.json().catch(() => ({}));
    const updated = await updateCreatorNewsletterSettings(session.user.id, body);
    return NextResponse.json({ success: true, message: t.newsletterSavedOk, newsletter: updated });
  } catch (error) {
    console.error("Update newsletter settings error:", error);
    return NextResponse.json({ success: false, error: t.newsletterUpdateErr }, { status: 500 });
  }
}
