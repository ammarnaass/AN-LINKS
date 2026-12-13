import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import {
  findCreatorRecoverySettings,
  listRecoverablePendingOrders,
  processAbandonedCheckoutsRecovery,
} from "@/features/products/server";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";

export async function GET(req: NextRequest) {
  const t = getPublicApiCopy(resolveApiLocale(req));
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
  }

  try {
    const pending = await listRecoverablePendingOrders(session.user.id);
    return NextResponse.json({
      success: true,
      recoverableCount: pending.length,
      orders: pending.map((o) => ({
        id: o.id,
        buyerEmail: o.buyerEmail,
        amount: o.amount,
        currency: o.currency,
        productTitle: o.product?.title || t.digitalProductFallback,
        createdAt: o.createdAt,
      })),
    });
  } catch (error) {
    return safeApiErrorResponse(error, t.libraryFetchErr, 500, "Orders recovery GET error");
  }
}

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;

  const t = getPublicApiCopy(resolveApiLocale(req));
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
  }

  const limited = await enforceRateLimitAsync(
    req,
    "orders_recovery",
    { maxAttempts: 10, windowMs: 60 * 1000 },
    session.user.id
  );
  if (limited) return limited;

  try {
    const user = await findCreatorRecoverySettings(session.user.id);
    if (!user) {
      return NextResponse.json({ success: false, error: t.userNotFound }, { status: 404 });
    }

    const result = await processAbandonedCheckoutsRecovery({
      creatorId: session.user.id,
      creatorUsername: user.username,
      whatsappEnabled: Boolean(user.profile?.whatsappAlertsEnabled),
    });

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    return safeApiErrorResponse(error, t.recoverySendErr, 500, "Orders recovery POST error");
  }
}
