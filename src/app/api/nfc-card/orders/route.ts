import { NextRequest, NextResponse } from "next/server";
import { getServerAuthStatus } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import {
  cancelPendingNfcOrderByUser,
  getNfcProductConfigState,
  getUserNfcOrders,
  submitNfcCardOrder,
} from "@/features/nfc-card/server";
import { LOCALE_COOKIE_NAME } from "@/shared/i18n/constants/locales";
import { resolveRequestLocale } from "@/shared/i18n/utils/accent-contrast";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";
import { resolveServiceErrorResponse } from "@/shared/lib/service-error";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getCommerceExtraApiCopy } from "@/shared/i18n/utils/commerce-extra-api-i18n";

export async function GET(req: NextRequest) {
  const locale = resolveApiLocale(req);
  const t = getCommerceExtraApiCopy(locale);
  try {
    const auth = await getServerAuthStatus();
    if (!auth.isAuthenticated || !auth.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }
    const [orders, productState] = await Promise.all([
      getUserNfcOrders(auth.user.id),
      getNfcProductConfigState({ strictDb: false }),
    ]);
    const cfg = productState.config;
    return NextResponse.json({
      success: true,
      orders,
      baseCardPrice: cfg.baseCardPrice,
      referenceCurrency: cfg.referenceCurrency,
      configVersion: productState.configVersion,
      productConfig: cfg,
      carrierOptions: cfg.carriers
        .filter((c) => c.isEnabled)
        .map((c) => ({
          code: c.code,
          nameAr: c.nameAr,
          nameEn: c.nameEn,
          nameFr: c.nameFr,
          cost: c.cost,
          currency: cfg.referenceCurrency,
          estimatedDays: locale === "en" ? c.estimatedDaysEn : locale === "fr" ? c.estimatedDaysFr : c.estimatedDaysAr,
          estimatedDaysEn: c.estimatedDaysEn,
          estimatedDaysFr: c.estimatedDaysFr,
          trackingBaseUrl: c.trackingBaseUrl,
        })),
      shippingCountries: cfg.countries
        .filter((c) => c.isEnabled)
        .map((c) => ({
          code: c.code,
          labelAr: c.labelAr,
          labelEn: c.labelEn,
          labelFr: c.labelFr,
          shippingMultiplier: c.shippingMultiplier,
        })),
    });
  } catch (error) {
    console.error("GET /api/nfc-card/orders error:", error);
    return NextResponse.json({ success: false, error: t.nfcOrdersFetchErr }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const t = getCommerceExtraApiCopy(resolveApiLocale(req));

  const rateLimit = await enforceRateLimitAsync(req, "nfc_order_create", { maxAttempts: 10, windowMs: 60 * 1000 });
  if (rateLimit) return rateLimit;

  try {
    const auth = await getServerAuthStatus();
    if (!auth.isAuthenticated || !auth.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ success: false, error: t.invalidRequest }, { status: 400 });
    }
    const reqLocale = resolveRequestLocale(req.cookies.get(LOCALE_COOKIE_NAME)?.value, req.headers.get("accept-language"));
    const headerIdempotencyKey = req.headers.get("idempotency-key")?.trim();
    const result = await submitNfcCardOrder({
      userId: auth.user.id,
      userEmail: auth.user.email,
      reqLocale,
      origin: req.nextUrl.origin || "",
      body: headerIdempotencyKey && !body.idempotencyKey ? { ...body, idempotencyKey: headerIdempotencyKey } : body,
      t,
    });
    return NextResponse.json(result.payload, { status: result.status });
  } catch (error) {
    console.error("POST /api/nfc-card/orders error:", error);
    return NextResponse.json({ success: false, error: t.nfcOrderCreateErr }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const locale = resolveApiLocale(req);
  const t = getCommerceExtraApiCopy(locale);

  try {
    const auth = await getServerAuthStatus();
    if (!auth.isAuthenticated || !auth.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }
    const rateLimit = await enforceRateLimitAsync(req, "nfc_order_cancel", { maxAttempts: 15, windowMs: 60 * 1000 }, auth.user.id);
    if (rateLimit) return rateLimit;
    const orderId = req.nextUrl.searchParams.get("id")?.trim();
    if (!orderId) {
      return NextResponse.json({ success: false, error: t.nfcOrderIdReq }, { status: 400 });
    }
    const cancelled = await cancelPendingNfcOrderByUser(auth.user.id, orderId);
    return NextResponse.json({ success: true, order: cancelled });
  } catch (error) {
    const resolved = resolveServiceErrorResponse(error, locale, t.nfcCancelErr, 500);
    return safeApiErrorResponse(error, resolved.message, resolved.status, "NFC orders DELETE error", locale);
  }
}
