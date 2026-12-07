import { NextResponse } from "next/server";
import { requireAdminSession } from "@/features/admin/server/admin.guard";
import { getFinancialOverview } from "@/features/admin/server/admin-financials.service";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";

export async function GET() {
  const guard = await requireAdminSession();
  if (!guard.authorized) return guard.response;

  try {
    const data = await getFinancialOverview();
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return safeApiErrorResponse(error, "فشل جلب النظرة العامة للبيانات المالية", 500, "Admin financial overview error");
  }
}
