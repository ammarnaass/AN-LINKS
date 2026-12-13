import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { unsubscribeCreatorAudienceSubscriber } from "@/features/bio/server";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";
import { getPublicHtmlCopy, resolvePublicLocale } from "@/shared/i18n/utils/public-html-locale";
import { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";

interface RouteParams {
  params: Promise<{ username: string }>;
}

async function handleUnsubscribe(
  request: NextRequest,
  { params }: RouteParams
): Promise<NextResponse> {
  const limited = await enforceRateLimitAsync(request, "creator_unsubscribe", {
    maxAttempts: 20,
    windowMs: 15 * 60 * 1000,
  });
  if (limited) return limited;

  const locale = resolvePublicLocale({
    langParam: request.nextUrl.searchParams.get("lang"),
    cookieHeader: request.headers.get("cookie"),
    acceptLanguage: request.headers.get("accept-language"),
  });
  const t = getPublicApiCopy(locale);

  try {
    const { username } = await params;
    const email = request.nextUrl.searchParams.get("email")?.trim().toLowerCase() || "";
    const sig = request.nextUrl.searchParams.get("sig")?.trim() || "";

    if (!username || !email || !sig) {
      return NextResponse.json({ success: false, error: t.unsubIncomplete }, { status: 400 });
    }

    const unsubscribed = await unsubscribeCreatorAudienceSubscriber({ username, email, sig });
    if (!unsubscribed) {
      return NextResponse.json({ success: false, error: t.unsubInvalidSig }, { status: 403 });
    }

    const ui = getPublicHtmlCopy(locale);
    const copy = ui.bioUnsub();

    if (request.headers.get("accept")?.includes("application/json")) {
      return NextResponse.json({ success: true, message: copy.jsonMessage });
    }

    const html = `<!DOCTYPE html><html lang="${ui.lang}" dir="${ui.dir}"><body style="font-family:sans-serif;background:#0f172a;color:#f8fafc;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;"><div style="max-width:440px;padding:32px;background:#1e293b;border-radius:16px;text-align:center;"><h2>${copy.heading}</h2><p style="color:#cbd5e1;">${copy.body}</p></div></body></html>`;
    return new NextResponse(html, {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  } catch (error) {
    return safeApiErrorResponse(error, t.subscribeErr, 500, "Bio unsubscribe error", locale);
  }
}

export async function GET(request: NextRequest, context: RouteParams) {
  return handleUnsubscribe(request, context);
}

export async function POST(request: NextRequest, context: RouteParams) {
  return handleUnsubscribe(request, context);
}
