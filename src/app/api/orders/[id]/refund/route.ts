import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { refundDigitalOrderByCreatorOrAdmin } from "@/features/orders/server/order-refund.service";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;

  const t = getPublicApiCopy(resolveApiLocale(request));
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
  }

  const limited = await enforceRateLimitAsync(
    request,
    "order_refund",
    { maxAttempts: 15, windowMs: 60 * 1000 },
    session.user.id
  );
  if (limited) return limited;

  try {
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const reason = typeof body?.reason === "string" ? body.reason.trim().slice(0, 300) : undefined;

    const result = await refundDigitalOrderByCreatorOrAdmin({
      orderId: id,
      actorUserId: session.user.id,
      isAdmin: session.user.role === "ADMIN",
      reason,
    });

    if (!result.ok) {
      const status =
        result.error === "ORDER_NOT_FOUND"
          ? 404
          : result.error === "UNAUTHORIZED"
            ? 403
            : result.error === "ALREADY_REFUNDED" || result.error === "REFUND_IN_PROGRESS"
              ? 409
              : 400;
      return NextResponse.json({ success: false, error: result.error }, { status });
    }

    return NextResponse.json({
      success: true,
      refundedAmount: result.refundedAmount,
    });
  } catch (err) {
    console.error("POST /api/orders/[id]/refund error:", err);
    return NextResponse.json({ success: false, error: t.orderRefundErr }, { status: 500 });
  }
}
