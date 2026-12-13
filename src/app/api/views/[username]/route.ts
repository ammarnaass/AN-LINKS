import { NextRequest, NextResponse } from "next/server";
import { isPublicBioUsernameActive, recordPageView } from "@/features/analytics/server";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";

interface RouteParams {
  params: Promise<{ username: string }>;
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  const limited = await enforceRateLimitAsync(request, "bio-views", {
    maxAttempts: 40,
    windowMs: 60_000,
  });
  if (limited) return limited;

  const { username } = await params;

  if (!username) {
    return NextResponse.json({ success: false, error: "Username is required" }, { status: 400 });
  }

  const isActive = await isPublicBioUsernameActive(username);
  if (!isActive) {
    return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
  }

  const userAgent = request.headers.get("user-agent");
  await recordPageView(username, userAgent, request.headers);

  return NextResponse.json({ success: true });
}

