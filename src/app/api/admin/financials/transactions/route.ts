import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/features/admin/server/admin.guard";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import {
  getAdminTransactions,
  refundAdminInvoice,
} from "@/features/admin/server/admin-financials.service";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAdminApiCopy } from "@/shared/i18n/utils/admin-api-i18n";

export async function GET(request: NextRequest) {
  const guard = await requireAdminSession(request);
  if (!guard.authorized) return guard.response;
  const t = getAdminApiCopy(resolveApiLocale(request));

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
    return safeApiErrorResponse(error, t.transactionsFetchErr, 500, "Admin transactions GET error");
  }
}

export async function POST(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;

  const guard = await requireAdminSession(request);
  if (!guard.authorized) return guard.response;
  const t = getAdminApiCopy(resolveApiLocale(request));

  try {
    const body = await request.json().catch(() => ({}));
    const invoiceId = typeof body.invoiceId === "string" ? body.invoiceId.trim() : "";
    const reason = typeof body.reason === "string" ? body.reason.trim() : t.adminOpErr;
    if (!invoiceId) {
      return NextResponse.json({ success: false, error: t.invoiceIdReq }, { status: 400 });
    }

    const result = await refundAdminInvoice(invoiceId, reason, guard.user.id);
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : t.adminOpErr;
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
