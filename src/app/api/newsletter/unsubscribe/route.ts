import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/shared/db";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { escapeHtml, verifyUnsubscribeSignature } from "@/shared/lib/html-escape";

async function handlePlatformUnsubscribe(request: NextRequest) {
  const limited = await enforceRateLimitAsync(request, "platform_unsubscribe", {
    maxAttempts: 20,
    windowMs: 15 * 60 * 1000,
  });
  if (limited) return limited;

  const email = request.nextUrl.searchParams.get("email")?.trim().toLowerCase() || "";
  const sig = request.nextUrl.searchParams.get("sig")?.trim() || "";

  if (!email || !sig || !verifyUnsubscribeSignature("platform", email, sig)) {
    return new NextResponse("رابط إلغاء الاشتراك غير صالح أو منتهي الصلاحية", { status: 400 });
  }

  if (typeof prisma.$transaction === "function") {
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
    ]).catch(async () => {
      await prisma.user?.updateMany?.({ where: { email }, data: { newsletterOptOut: true } }).catch(() => {});
      await prisma.creatorSubscriber?.updateMany?.({
        where: { email },
        data: { status: "UNSUBSCRIBED" },
      });
    });
  } else {
    await prisma.user?.updateMany?.({ where: { email }, data: { newsletterOptOut: true } }).catch(() => {});
    await prisma.creatorSubscriber?.updateMany?.({
      where: { email },
      data: { status: "UNSUBSCRIBED" },
    });
  }

  const safeEmail = escapeHtml(email);
  return new NextResponse(
    `<html dir="rtl" lang="ar"><body style="font-family:Arial,sans-serif;text-align:center;padding:48px;background:#0f172a;color:#f8fafc;"><h2>تم إلغاء اشتراكك بنجاح</h2><p>لن تتلقى رسائل إعلانية من النشرة العامة لمنصة AN LINKS على البريد ${safeEmail}.</p></body></html>`,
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
  return handlePlatformUnsubscribe(request);
}

export async function POST(request: NextRequest) {
  return handlePlatformUnsubscribe(request);
}
