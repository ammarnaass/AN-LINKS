import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { recordAffiliateClick } from "@/features/affiliate/server/creator-affiliate.service";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  const limited = await enforceRateLimitAsync(req, "affiliate_ref_click", {
    maxAttempts: 60,
    windowMs: 60 * 1000,
  });
  if (limited) return limited;

  const { code } = await params;
  const destinationUrl = await recordAffiliateClick(code);

  const target = destinationUrl || new URL("/", req.url).toString();
  const res = NextResponse.redirect(target, 307);

  if (destinationUrl && code && /^[a-zA-Z0-9_-]{2,40}$/.test(code)) {
    res.cookies.set("anlinks_ref", code.toUpperCase(), {
      path: "/",
      maxAge: 30 * 24 * 60 * 60,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    });
  }

  return res;
}
