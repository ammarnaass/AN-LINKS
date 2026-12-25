import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { safeCaughtErrorResponse } from "@/shared/lib/safe-api-error";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { createPublicBooking, type PublicBookingBody } from "@/features/appointments/server";
import { resolveMediaEntitlementSecret } from "@/features/bio/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";

export async function POST(req: NextRequest, { params }: { params: Promise<{ username: string }> }) {
  const rateLimit = await enforceRateLimitAsync(req, "bio-book", { maxAttempts: 15, windowMs: 60000 });
  if (rateLimit) return rateLimit;

  try {
    const body = (await req.json()) as PublicBookingBody;
    const reqLocale = resolveApiLocale(req, typeof body?.locale === "string" ? body.locale : undefined);
    const t = getPublicApiCopy(reqLocale);
    const { username } = await params;

    const result = await createPublicBooking({
      username,
      body,
      locale: reqLocale,
      refCode: req.cookies.get("anlinks_ref")?.value?.trim() || null,
      origin: req.nextUrl.origin || "",
      t,
    });

    const res = NextResponse.json(result.payload, { status: result.status });
    if (result.claimCookieRef) {
      const sig = crypto.createHmac("sha256", resolveMediaEntitlementSecret()).update(`claim:${result.claimCookieRef}`).digest("hex");
      res.cookies.set("anlinks_claim_sig", sig, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 3600 });
    }
    return res;
  } catch (error) {
    const locale = resolveApiLocale(req);
    const t = getPublicApiCopy(locale);
    if (error instanceof Error && error.message === "SLOT_BUSY_CALENDAR") {
      return NextResponse.json({ success: false, code: "SLOT_BUSY_CALENDAR", error: t.slotBusyCalendar }, { status: 409 });
    }
    if (error instanceof Error && error.message === "SLOT_ALREADY_RESERVED") {
      return NextResponse.json({ success: false, error: t.slotReserved }, { status: 409 });
    }
    return safeCaughtErrorResponse(error, t.bookFailed, 400, "Public booking POST error", locale);
  }
}
