import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { buildGoogleCalendarAuthUrl } from "@/features/appointments/server/google-calendar.service";

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
    }

    const host = req.headers.get("host") || "localhost:3000";
    const protocol = req.headers.get("x-forwarded-proto") || (host.includes("localhost") ? "http" : "https");
    const redirectUri = `${protocol}://${host}/api/appointments/calendar/callback`;

    const authUrl = buildGoogleCalendarAuthUrl(session.user.id, redirectUri);
    if (!authUrl) {
      return NextResponse.json(
        { success: false, error: "بيانات اعتماد Google OAuth غير مهيأة" },
        { status: 503 }
      );
    }

    return NextResponse.json({ success: true, authUrl });
  } catch (error) {
    console.error("GET /api/appointments/calendar/connect error:", error);
    return NextResponse.json({ success: false, error: "فشل إنشاء رابط الربط" }, { status: 500 });
  }
}
