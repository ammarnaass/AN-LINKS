import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import {
  exchangeGoogleOAuthCode,
  verifyGoogleCalendarOAuthState,
} from "@/features/appointments/server/google-calendar.service";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const stateRaw = req.nextUrl.searchParams.get("state");
  const error = req.nextUrl.searchParams.get("error");

  const baseUrl = req.nextUrl.origin;
  if (error || !code || !stateRaw) {
    return NextResponse.redirect(`${baseUrl}/dashboard/bookings?calendar_error=access_denied`);
  }

  try {
    const verified = verifyGoogleCalendarOAuthState(stateRaw);
    const session = await getServerSession(authOptions);
    if (!verified?.userId || !session?.user?.id || session.user.id !== verified.userId) {
      return NextResponse.redirect(`${baseUrl}/dashboard/bookings?calendar_error=invalid_state`);
    }

    const redirectUri = `${baseUrl}/api/appointments/calendar/callback`;

    await exchangeGoogleOAuthCode(code, redirectUri, verified.userId);
    return NextResponse.redirect(`${baseUrl}/dashboard/bookings?calendar=connected`);
  } catch (err) {
    console.error("Google calendar callback error:", err);
    return NextResponse.redirect(`${baseUrl}/dashboard/bookings?calendar_error=exchange_failed`);
  }
}
