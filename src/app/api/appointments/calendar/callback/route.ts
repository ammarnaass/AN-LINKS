import { NextRequest, NextResponse } from "next/server";
import { exchangeGoogleOAuthCode } from "@/features/appointments/server/google-calendar.service";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const stateRaw = req.nextUrl.searchParams.get("state");
  const error = req.nextUrl.searchParams.get("error");

  const baseUrl = req.nextUrl.origin;
  if (error || !code || !stateRaw) {
    return NextResponse.redirect(`${baseUrl}/dashboard/bookings?calendar_error=access_denied`);
  }

  try {
    const state = JSON.parse(Buffer.from(stateRaw, "base64url").toString("utf-8"));
    const userId = state?.userId;
    if (!userId) {
      return NextResponse.redirect(`${baseUrl}/dashboard/bookings?calendar_error=invalid_state`);
    }

    const host = req.headers.get("host") || "localhost:3000";
    const protocol = req.headers.get("x-forwarded-proto") || (host.includes("localhost") ? "http" : "https");
    const redirectUri = `${protocol}://${host}/api/appointments/calendar/callback`;

    await exchangeGoogleOAuthCode(code, redirectUri, userId);
    return NextResponse.redirect(`${baseUrl}/dashboard/bookings?calendar=connected`);
  } catch (err) {
    console.error("Google calendar callback error:", err);
    return NextResponse.redirect(`${baseUrl}/dashboard/bookings?calendar_error=exchange_failed`);
  }
}
