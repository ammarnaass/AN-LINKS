import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/features/admin/server/admin.guard";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { syncAllCurrencyRates } from "@/features/subscriptions/server";

export async function POST(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;

  const guard = await requireAdminSession();
  if (!guard.authorized) return guard.response;

  try {
    const result = await syncAllCurrencyRates(guard.user.id);
    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    return safeApiErrorResponse(error, "فشل مزامنة أسعار الصرف الحية", 500, "Admin currencies sync error");
  }
}
