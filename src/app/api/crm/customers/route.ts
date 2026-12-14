import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { getCreatorCustomers, updateCustomerTags } from "@/features/crm/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { safeApiErrorResponse, safeCaughtErrorResponse } from "@/shared/lib/safe-api-error";
import { getStudioApiCopy } from "@/shared/i18n/utils/studio-api-i18n";

export async function GET(req: NextRequest) {
  const locale = resolveApiLocale(req);
  const t = getStudioApiCopy(locale);
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const query = searchParams.get("q") ?? undefined;
    const tag = searchParams.get("tag") ?? undefined;

    const data = await getCreatorCustomers(session.user.id, { query, tag });
    return NextResponse.json({ success: true, ...data });
  } catch (error) {
    return safeApiErrorResponse(error, t.invalidRequest, 500, "CRM customers GET error", locale);
  }
}

export async function PATCH(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const t = getStudioApiCopy(resolveApiLocale(req));

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const customerId = typeof body?.customerId === "string" ? body.customerId.trim() : "";
    const tags = Array.isArray(body?.tags)
      ? body.tags.filter((t: unknown): t is string => typeof t === "string").slice(0, 20)
      : [];
    if (!customerId) {
      return NextResponse.json({ success: false, error: t.customerIdReq }, { status: 400 });
    }
    const customer = await updateCustomerTags(session.user.id, customerId, tags);
    return NextResponse.json({ success: true, customer });
  } catch (err: unknown) {
    return safeCaughtErrorResponse(err, t.invalidRequest, 400, "CRM customers PATCH error", resolveApiLocale(req));
  }
}
