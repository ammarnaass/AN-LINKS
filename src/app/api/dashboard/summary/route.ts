import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { getDashboardSummaryData } from "@/features/dashboard/server/dashboard-summary.service";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
    }

    const summary = await getDashboardSummaryData(session.user.id);
    return NextResponse.json({ success: true, summary });
  } catch (error) {
    console.error("Dashboard summary error:", error);
    return NextResponse.json({ success: false, error: "فشل جلب ملخص لوحة التحكم" }, { status: 500 });
  }
}
