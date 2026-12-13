import { NextRequest, NextResponse } from "next/server";
import {
  applyNewsletterUnsubscribe,
  resolveCreatorIdForNewsletterUnsubscribe,
} from "@/features/newsletter/server";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";
import { escapeHtml, verifyUnsubscribeSignature } from "@/shared/lib/html-escape";
import { getPublicHtmlCopy, resolvePublicLocale } from "@/shared/i18n/utils/public-html-locale";
import { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";

async function handleNewsletterUnsubscribe(request: NextRequest) {
  const limited = await enforceRateLimitAsync(request, "platform_unsubscribe", {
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
    const email = request.nextUrl.searchParams.get("email")?.trim().toLowerCase() || "";
    const sig = request.nextUrl.searchParams.get("sig")?.trim() || "";
    const scope = await resolveCreatorIdForNewsletterUnsubscribe({
      explicitCreatorId: request.nextUrl.searchParams.get("creatorId")?.trim() || "",
      creatorSlug: request.nextUrl.searchParams.get("creator")?.trim().toLowerCase() || "",
    });

    const scopeKey = scope.scoped ? scope.creatorId || "" : "platform";
    const ui = getPublicHtmlCopy(locale);

    if (!email || !sig || !scopeKey || !verifyUnsubscribeSignature(scopeKey, email, sig)) {
      return new NextResponse(ui.invalidUnsubSig, {
        status: 400,
        headers: { "Content-Type": "text/plain; charset=utf-8", "X-Content-Type-Options": "nosniff" },
      });
    }

    await applyNewsletterUnsubscribe({ email, scoped: scope.scoped, creatorId: scope.creatorId });

    const safeEmail = escapeHtml(email);
    const copy = ui.newsletterUnsub(scope.scoped, safeEmail);

    return new NextResponse(
      `<html dir="${ui.dir}" lang="${ui.lang}"><body style="font-family:Arial,sans-serif;text-align:center;padding:48px;background:#0f172a;color:#f8fafc;"><h2>${copy.heading}</h2><p>${copy.body}</p></body></html>`,
      {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "X-Content-Type-Options": "nosniff",
        },
      }
    );
  } catch (error) {
    return safeApiErrorResponse(error, t.subscribeErr, 500, "Newsletter unsubscribe error", locale);
  }
}

export async function GET(request: NextRequest) {
  return handleNewsletterUnsubscribe(request);
}

export async function POST(request: NextRequest) {
  return handleNewsletterUnsubscribe(request);
}
