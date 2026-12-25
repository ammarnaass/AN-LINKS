import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { dispatchCreatorBroadcastFromRequest, listCreatorNewsletterBroadcasts } from "@/features/newsletter/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getSettingsApiCopy } from "@/shared/i18n/utils/settings-api-i18n";

export async function GET(request: NextRequest) {
  const t = getSettingsApiCopy(resolveApiLocale(request));
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });

    const broadcasts = await listCreatorNewsletterBroadcasts(session.user.id);
    return NextResponse.json({ success: true, broadcasts });
  } catch (error) {
    console.error("Fetch broadcasts error:", error);
    return NextResponse.json({ success: false, error: t.campaignsFetchErr }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;
  const reqLocale = resolveApiLocale(request);
  const t = getSettingsApiCopy(reqLocale);

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });

    const limited = await enforceRateLimitAsync(
      request,
      "newsletter_broadcast",
      { maxAttempts: 10, windowMs: 60 * 1000 },
      session.user.id
    );
    if (limited) return limited;

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const outcome = await dispatchCreatorBroadcastFromRequest({
      request,
      creatorId: session.user.id,
      creatorEmail: session.user.email,
      body,
      reqLocale,
      t,
    });
    return NextResponse.json(outcome.payload, { status: outcome.status });
  } catch (error) {
    console.error("Broadcast dispatch error:", error);
    return NextResponse.json({ success: false, error: t.broadcastSendErr }, { status: 500 });
  }
}
