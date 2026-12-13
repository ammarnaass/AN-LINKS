import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { getCreatorTaxVat, updateCreatorTaxVat } from "@/features/settings/server";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getSettingsApiCopy } from "@/shared/i18n/utils/settings-api-i18n";

export async function GET(req: NextRequest) {
  const t = getSettingsApiCopy(resolveApiLocale(req));
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });

  try {
    const vatNumber = await getCreatorTaxVat(session.user.id);
    return NextResponse.json({ success: true, vatNumber });
  } catch (error) {
    return safeApiErrorResponse(error, t.profileFetchErr, 500, "Settings tax GET error");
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
    const raw = typeof body?.vatNumber === "string" ? body.vatNumber.trim() : "";
    if (raw && !/^\d{15}$/.test(raw)) {
      return NextResponse.json({ success: false, error: t.taxVatFormatErr }, { status: 400 });
    }
    const vatNumber = await updateCreatorTaxVat(session.user.id, session.user.name, raw || null);
    return NextResponse.json({ success: true, vatNumber });
  } catch (error) {
    return safeApiErrorResponse(error, t.profileUpdateErr, 500, "Settings tax PUT error");
  }
}
