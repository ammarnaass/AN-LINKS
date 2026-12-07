import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/features/admin/server/admin.guard";
import { listAdminNfcOrders } from "@/features/nfc-card/server/nfc-fulfillment.service";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";

export async function GET(req: NextRequest) {
  const guard = await requireAdminSession();
  if (!guard.authorized) return guard.response;

  try {
    const status = req.nextUrl.searchParams.get("status") || undefined;
    const page = Number(req.nextUrl.searchParams.get("page") || "1");
    const limit = Number(req.nextUrl.searchParams.get("limit") || "50");
    const result = await listAdminNfcOrders(status, page, limit);
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    const httpStatus = error instanceof Error && error.message.includes("غير صالحة") ? 400 : 500;
    return safeApiErrorResponse(error, "تعذر جلب طلبات بطاقات NFC", httpStatus, "Admin NFC orders GET error");
  }
}
