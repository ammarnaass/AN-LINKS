import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { refundOrderForRequest } from "@/features/orders/server";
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
    const outcome = await refundOrderForRequest({
      orderId: id,
      actorUserId: session.user.id,
      isAdmin: session.user.role === "ADMIN",
      body,
    });
    return NextResponse.json(outcome.payload, { status: outcome.status });
  } catch (err) {
    console.error("POST /api/orders/[id]/refund error:", err);
    return NextResponse.json({ success: false, error: t.orderRefundErr }, { status: 500 });
  }
}
