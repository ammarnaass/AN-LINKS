import { NextRequest, NextResponse } from "next/server";
import {
  AdminSubscriptionError,
  grantAdminSubscription,
  recordManualPaidSubscription,
  requireAdminSession,
  updateAdminUserSubscription,
} from "@/features/admin/server";
import type {
  AdminGrantSubscriptionPayload,
  AdminManualPaymentPayload,
  AdminPatchSubscriptionPayload,
} from "@/features/admin";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAdminApiCopy } from "@/shared/i18n/utils/admin-api-i18n";
import { safeCaughtErrorResponse } from "@/shared/lib/safe-api-error";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;

  const guard = await requireAdminSession(request);
  if (!guard.authorized) return guard.response;
  const locale = resolveApiLocale(request);
  const t = getAdminApiCopy(locale);
  const { id } = await params;

  if (!id || !id.trim()) {
    return NextResponse.json({ success: false, error: t.invalidRequest }, { status: 400 });
  }

  try {
    const body = (await request.json().catch(() => null)) as
      | AdminGrantSubscriptionPayload
      | AdminManualPaymentPayload
      | null;
    if (!body || typeof body !== "object") {
      return NextResponse.json({ success: false, error: t.invalidRequest }, { status: 400 });
    }

    const summary =
      body.action === "MANUAL_PAYMENT"
        ? await recordManualPaidSubscription(id, body, guard.user.id)
        : body.action === "GRANT"
        ? await grantAdminSubscription(id, body, guard.user.id)
        : (() => {
            throw new AdminSubscriptionError(t.invalidRequest, 400);
          })();

    return NextResponse.json({ success: true, data: summary }, { status: 200 });
  } catch (error) {
    if (error instanceof AdminSubscriptionError) {
      return NextResponse.json({ success: false, error: error.message }, { status: error.status });
    }
    return safeCaughtErrorResponse(error, t.adminOpErr, 400, "Admin user subscription POST error", locale);
  }
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;

  const guard = await requireAdminSession(request);
  if (!guard.authorized) return guard.response;
  const locale = resolveApiLocale(request);
  const t = getAdminApiCopy(locale);
  const { id } = await params;

  if (!id || !id.trim()) {
    return NextResponse.json({ success: false, error: t.invalidRequest }, { status: 400 });
  }

  try {
    const body = (await request.json().catch(() => null)) as AdminPatchSubscriptionPayload | null;
    if (!body || !body.action) {
      return NextResponse.json({ success: false, error: t.invalidRequest }, { status: 400 });
    }

    const summary = await updateAdminUserSubscription(id, body, guard.user.id);
    return NextResponse.json({ success: true, data: summary }, { status: 200 });
  } catch (error) {
    if (error instanceof AdminSubscriptionError) {
      return NextResponse.json({ success: false, error: error.message }, { status: error.status });
    }
    return safeCaughtErrorResponse(error, t.adminOpErr, 400, "Admin user subscription PATCH error", locale);
  }
}
