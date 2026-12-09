import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { buildGoogleCalendarAuthUrl } from "@/features/appointments/server/google-calendar.service";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getStudioApiCopy } from "@/shared/i18n/utils/studio-api-i18n";

export async function GET(req: NextRequest) {
  const t = getStudioApiCopy(resolveApiLocale(req));
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const redirectUri = `${req.nextUrl.origin}/api/appointments/calendar/callback`;

    const authUrl = buildGoogleCalendarAuthUrl(session.user.id, redirectUri);
    if (!authUrl) {
      return NextResponse.json(
        { success: false, error: t.calendarOAuthUnconfigured },
        { status: 503 }
      );
    }

    return NextResponse.json({ success: true, authUrl });
  } catch (error) {
    console.error("GET /api/appointments/calendar/connect error:", error);
    return NextResponse.json({ success: false, error: t.calendarConnectErr }, { status: 500 });
  }
}
