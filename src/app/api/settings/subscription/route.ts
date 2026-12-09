import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import {
  getActiveSubscription,
  cancelSubscriptionAtPeriodEnd,
  getUserInvoices,
} from "@/features/settings/server/subscription.service";
import { resolvePlatformTaxConfig } from "@/features/payments/services/zatca-tlv.service";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getSettingsApiCopy } from "@/shared/i18n/utils/settings-api-i18n";

export async function GET(req: NextRequest) {
  const t = getSettingsApiCopy(resolveApiLocale(req));
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const [subscription, invoices] = await Promise.all([
      getActiveSubscription(session.user.id),
      getUserInvoices(session.user.id),
    ]);
    const taxConfig = resolvePlatformTaxConfig();

    return NextResponse.json({
      success: true,
      data: {
        subscription,
        invoices,
        vatNumber: taxConfig.vatNumber || null,
        sellerName: taxConfig.sellerName,
      },
    });
  } catch (err: unknown) {
    return safeApiErrorResponse(err, t.subFetchErr, 500, "Settings subscription GET error");
  }
}

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const t = getSettingsApiCopy(resolveApiLocale(req));

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const limited = await enforceRateLimitAsync(
      req,
      "settings_subscription",
      { maxAttempts: 10, windowMs: 60 * 1000 },
      session.user.id
    );
    if (limited) return limited;

    const body = await req.json().catch(() => ({}));
    const { action } = body;

    if (action === "cancel") {
      const canceled = await cancelSubscriptionAtPeriodEnd(session.user.id);
      return NextResponse.json({
        success: true,
        data: {
          status: canceled.status,
          cancelAtPeriodEnd: canceled.cancelAtPeriodEnd,
          currentPeriodEnd: canceled.currentPeriodEnd,
        },
        message: t.subCancelSetOk,
      });
    }

    return NextResponse.json({ success: false, error: t.unknownAction }, { status: 400 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : t.subUpdateErr;
    return NextResponse.json({ success: false, error: msg }, { status: 400 });
  }
}
