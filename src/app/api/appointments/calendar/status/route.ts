import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { getCalendarIntegrationStatus } from "@/features/appointments/server/google-calendar.service";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
    }

    const status = await getCalendarIntegrationStatus(session.user.id);
    return NextResponse.json({ success: true, status });
  } catch (error) {
    console.error("GET /api/appointments/calendar/status error:", error);
    return NextResponse.json({ success: false, error: "فشل جلب حالة التقويم" }, { status: 500 });
  }
}
