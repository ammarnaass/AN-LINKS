import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/shared/db";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { escapeHtml, verifyUnsubscribeSignature } from "@/shared/lib/html-escape";
import { getPublicHtmlCopy, resolvePublicLocale } from "@/shared/i18n/utils/public-html-locale";

async function resolveCreatorIdScope(request: NextRequest): Promise<{ scoped: boolean; creatorId: string | null }> {
  const explicitCreatorId = request.nextUrl.searchParams.get("creatorId")?.trim() || "";
  if (explicitCreatorId) {
    return { scoped: true, creatorId: explicitCreatorId };
  }

  const creatorSlug = request.nextUrl.searchParams.get("creator")?.trim().toLowerCase() || "";
  if (creatorSlug) {
    if (typeof prisma.user?.findUnique !== "function") {
      return { scoped: true, creatorId: null };
    }
    const creator = await prisma.user.findUnique({
      where: { username: creatorSlug },
      select: { id: true },
    });
    return { scoped: true, creatorId: creator?.id || null };
  }

  return { scoped: false, creatorId: null };
}

async function handleNewsletterUnsubscribe(request: NextRequest) {
  const limited = await enforceRateLimitAsync(request, "platform_unsubscribe", {
    maxAttempts: 20,
    windowMs: 15 * 60 * 1000,
  });
  if (limited) return limited;

  const email = request.nextUrl.searchParams.get("email")?.trim().toLowerCase() || "";
  const sig = request.nextUrl.searchParams.get("sig")?.trim() || "";
  const scope = await resolveCreatorIdScope(request);

  const scopeKey = scope.scoped ? scope.creatorId || "" : "platform";
  const locale = resolvePublicLocale({
    langParam: request.nextUrl.searchParams.get("lang"),
    cookieHeader: request.headers.get("cookie"),
    acceptLanguage: request.headers.get("accept-language"),
  });
  const ui = getPublicHtmlCopy(locale);

  if (!email || !sig || !scopeKey || !verifyUnsubscribeSignature(scopeKey, email, sig)) {
    return new NextResponse(ui.invalidUnsubSig, {
      status: 400,
      headers: { "Content-Type": "text/plain; charset=utf-8", "X-Content-Type-Options": "nosniff" },
    });
  }

  if (scope.scoped && scope.creatorId) {
    await prisma.creatorSubscriber.updateMany({
      where: { creatorId: scope.creatorId, email },
      data: { status: "UNSUBSCRIBED" },
    });
  } else if (typeof prisma.$transaction === "function") {
    try {
      await prisma.$transaction([
        ...(prisma.user?.updateMany
          ? [
              prisma.user.updateMany({
                where: { email },
                data: { newsletterOptOut: true },
              }),
            ]
          : []),
        prisma.creatorSubscriber.updateMany({
          where: { email },
          data: { status: "UNSUBSCRIBED" },
        }),
      ]);
    } catch {
      try {
        await prisma.user?.updateMany?.({ where: { email }, data: { newsletterOptOut: true } });
      } catch {}
      await prisma.creatorSubscriber?.updateMany?.({
        where: { email },
        data: { status: "UNSUBSCRIBED" },
      });
    }
  } else {
    try {
      await prisma.user?.updateMany?.({ where: { email }, data: { newsletterOptOut: true } });
    } catch {}
    await prisma.creatorSubscriber?.updateMany?.({
      where: { email },
      data: { status: "UNSUBSCRIBED" },
    });
  }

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
}

export async function GET(request: NextRequest) {
  return handleNewsletterUnsubscribe(request);
}

export async function POST(request: NextRequest) {
  return handleNewsletterUnsubscribe(request);
}
