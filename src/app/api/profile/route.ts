import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import {
  getCreatorProfileForSettings,
  updateCreatorProfileWithValidation,
} from "@/features/settings/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getStudioApiCopy } from "@/shared/i18n/utils/studio-api-i18n";

export async function GET(request: NextRequest) {
  const t = getStudioApiCopy(resolveApiLocale(request));
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorizedLogin }, { status: 401 });
    }
    const profile = await getCreatorProfileForSettings(session.user.id);
    if (!profile) return NextResponse.json({ success: false, error: t.userNotFound }, { status: 404 });
    return NextResponse.json({ success: true, profile });
  } catch (error) {
    console.error("Profile fetch error:", error);
    return NextResponse.json({ success: false, error: t.profileFetchErr }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;
  const locale = resolveApiLocale(request);
  const t = getStudioApiCopy(locale);

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorizedLogin }, { status: 401 });
    }
    const body = await request.json();
    const result = await updateCreatorProfileWithValidation({
      userId: session.user.id,
      userRole: session.user.role,
      userName: session.user.name,
      body,
      locale,
      copy: t,
    });
    return NextResponse.json(result.body, { status: result.status });
  } catch (error) {
    console.error("Profile update error:", error);
    return NextResponse.json({ success: false, error: t.profileSaveErr }, { status: 500 });
  }
}
