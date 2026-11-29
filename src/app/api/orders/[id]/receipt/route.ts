import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { buildCreatorOrderReceipt } from "@/features/orders/server/order-receipt.service";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const receipt = await buildCreatorOrderReceipt(id, session.user.id);
    return NextResponse.json({ success: true, receipt });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "تعذر جلب الفاتورة";
    return NextResponse.json({ success: false, error: msg }, { status: 404 });
  }
}
