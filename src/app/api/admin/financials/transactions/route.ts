import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/features/admin/server/admin.guard";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import {
  getAdminTransactions,
  refundAdminInvoice,
} from "@/features/admin/server/admin-financials.service";

export async function GET(request: NextRequest) {
  const guard = await requireAdminSession();
  if (!guard.authorized) return guard.response;

  const searchParams = request.nextUrl.searchParams;
  const pageRaw = searchParams.get("page");
  const limitRaw = searchParams.get("limit");
  const statusParam = searchParams.get("status");
  const gatewayParam = searchParams.get("gateway");
  const searchParam = searchParams.get("search")?.trim() || undefined;

  const parsedPage = pageRaw ? Number(pageRaw) : undefined;
  const parsedLimit = limitRaw ? Number(limitRaw) : undefined;
  const page = parsedPage && Number.isFinite(parsedPage) && parsedPage >= 1 ? Math.floor(parsedPage) : undefined;
  const limit = parsedLimit && Number.isFinite(parsedLimit) && parsedLimit >= 1 ? Math.floor(parsedLimit) : undefined;
  const status = statusParam || undefined;
  const gateway = gatewayParam || undefined;

  try {
    const result = await getAdminTransactions({
      page,
      limit,
      status,
      gateway,
      search: searchParam,
    } as Parameters<typeof getAdminTransactions>[0]);

    return NextResponse.json({ success: true, data: result, ...result });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "فشل جلب المعاملات والفواتير المالية";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;

  const guard = await requireAdminSession();
  if (!guard.authorized) return guard.response;

  try {
    const body = await request.json().catch(() => ({}));
    const invoiceId = typeof body.invoiceId === "string" ? body.invoiceId.trim() : "";
    const reason = typeof body.reason === "string" ? body.reason.trim() : "استرداد إداري";
    if (!invoiceId) {
      return NextResponse.json({ success: false, error: "معرف الفاتورة مطلوب" }, { status: 400 });
    }

    const result = await refundAdminInvoice(invoiceId, reason, guard.user.id);
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "فشل استرداد الفاتورة";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
