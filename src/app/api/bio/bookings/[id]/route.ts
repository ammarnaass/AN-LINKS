import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import {
  executeBookingPortalMutation,
  getBookingPortalDetails,
  mapBookingPortalError,
} from "@/features/appointments/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";

function extractToken(req: NextRequest, bodyToken?: unknown): string {
  return (
    req.headers.get("x-manage-token") ||
    (typeof bodyToken === "string" ? bodyToken : "") ||
    new URL(req.url).searchParams.get("token") ||
    ""
  ).trim();
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const rateLimit = await enforceRateLimitAsync(req, "bio-manage-get", {
    maxAttempts: 40,
    windowMs: 60000,
  });
  if (rateLimit) return rateLimit;

  const t = getPublicApiCopy(resolveApiLocale(req));
  try {
    const { id } = await params;
    const rawToken = extractToken(req);
    const res = await getBookingPortalDetails(id, rawToken, t);
    if (!res.ok) {
      return NextResponse.json({ success: false, error: res.error }, { status: res.status });
    }
    return NextResponse.json(res.payload, {
      headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
    });
  } catch (error) {
    console.error("Client manage portal GET error:", error);
    return NextResponse.json({ success: false, error: t.bookingFetchErr }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;

  const rateLimit = await enforceRateLimitAsync(req, "bio-manage-patch", {
    maxAttempts: 20,
    windowMs: 60000,
  });
  if (rateLimit) return rateLimit;

  try {
    const { id } = await params;
    const body = (await req.json()) as Record<string, unknown>;
    const rawToken = extractToken(req, body.token);
    const reqLocale = resolveApiLocale(req, typeof body?.locale === "string" ? body.locale : undefined);
    const t = getPublicApiCopy(reqLocale);

    const res = await executeBookingPortalMutation({ bookingId: id, rawToken, body, reqLocale, t });
    return NextResponse.json(res.payload, { status: res.status });
  } catch (error) {
    const t = getPublicApiCopy(resolveApiLocale(req));
    const { status, errorText, code } = mapBookingPortalError(error, t);
    return NextResponse.json({ success: false, error: errorText, code }, { status });
  }
}
