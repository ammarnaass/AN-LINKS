import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/features/admin/server/admin.guard";
import { updateNfcOrderStatusByAdmin } from "@/features/nfc-card/server/nfc-fulfillment.service";
import { NfcOrderStatus } from "@/features/nfc-card/types/nfc-orders.types";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function PATCH(req: NextRequest, { params }: RouteParams) {
  const guard = await requireAdminSession();
  if (!guard.authorized) return guard.response;

  try {
    const { id } = await params;
    const body = await req.json();

    const order = await updateNfcOrderStatusByAdmin(id, {
      status: body.status as NfcOrderStatus | undefined,
      trackingNumber: body.trackingNumber,
    });

    return NextResponse.json({ success: true, order });
  } catch (error: any) {
    console.error("PATCH /api/admin/nfc-orders/[id] error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "فشل تحديث حالة الشحنة" },
      { status: 500 }
    );
  }
}
