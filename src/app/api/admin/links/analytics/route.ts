import { NextResponse } from "next/server";
import { requireAdminSession } from "@/features/admin/server/admin.guard";
import { getAdminPlatformAnalytics } from "@/features/admin/server/admin-links.service";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";

export async function GET() {
  const guard = await requireAdminSession();
  if (!guard.authorized) return guard.response;

  try {
    const analytics = await getAdminPlatformAnalytics();
    return NextResponse.json({
      success: true,
      ...analytics,
      data: analytics,
    });
  } catch (error) {
    return safeApiErrorResponse(error, "فشل جلب تحليلات المنصات", 500, "Admin links analytics GET error");
  }
}

