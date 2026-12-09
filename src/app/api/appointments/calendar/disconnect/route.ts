import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { disconnectCalendarIntegration } from "@/features/appointments/server/google-calendar.service";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getStudioApiCopy } from "@/shared/i18n/utils/studio-api-i18n";

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const t = getStudioApiCopy(resolveApiLocale(req));

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    await disconnectCalendarIntegration(session.user.id);
    return NextResponse.json({ success: true, disconnected: true });
  } catch (error) {
    console.error("POST /api/appointments/calendar/disconnect error:", error);
    return NextResponse.json({ success: false, error: t.calendarDisconnectErr }, { status: 500 });
  }
}
