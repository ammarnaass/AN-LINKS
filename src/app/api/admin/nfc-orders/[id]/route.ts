import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/features/admin/server/admin.guard";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { updateNfcOrderStatusByAdmin } from "@/features/nfc-card/server/nfc-fulfillment.service";
import { logFinancialAudit } from "@/features/admin/server/financials/audit.service";
import { NfcOrderStatus } from "@/features/nfc-card/types/nfc-orders.types";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function PATCH(req: NextRequest, { params }: RouteParams) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;

  const guard = await requireAdminSession();
  if (!guard.authorized) return guard.response;

  try {
    const { id } = await params;
    const body = await req.json().catch(() => ({}));

    const order = await updateNfcOrderStatusByAdmin(id, {
      status: body.status as NfcOrderStatus | undefined,
      trackingNumber: typeof body.trackingNumber === "string" ? body.trackingNumber : undefined,
    });

    await logFinancialAudit(guard.user.id, "UPDATE_NFC_ORDER", "NfcCardOrder", id, {
      status: order.status,
      trackingNumber: order.trackingNumber,
    }).catch((auditErr) => console.error("NFC order audit log error:", auditErr));

    return NextResponse.json({ success: true, order });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "فشل تحديث حالة الشحنة";
    const status = msg.includes("غير موجود")
      ? 404
      : msg.includes("غير صالحة") || msg.includes("لا يمكن")
        ? 400
        : 500;
    return NextResponse.json({ success: false, error: msg }, { status });
  }
}
