import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/shared/db";
import { verifyUnsubscribeSignature } from "@/lib/html-escape";

export async function GET(request: NextRequest) {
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
        where: { email, source: "platform" },
        data: { status: "UNSUBSCRIBED" },
      }),
    ]).catch(async () => {
      await prisma.user?.updateMany?.({ where: { email }, data: { newsletterOptOut: true } }).catch(() => {});
      await prisma.creatorSubscriber?.updateMany?.({
        where: { email, source: "platform" },
        data: { status: "UNSUBSCRIBED" },
      });
    });
  } else {
    await prisma.user?.updateMany?.({ where: { email }, data: { newsletterOptOut: true } }).catch(() => {});
    await prisma.creatorSubscriber?.updateMany?.({
      where: { email, source: "platform" },
      data: { status: "UNSUBSCRIBED" },
    });
  }

  return new NextResponse(
    `<html dir="rtl" lang="ar"><body style="font-family:Arial,sans-serif;text-align:center;padding:48px;background:#0f172a;color:#f8fafc;"><h2>تم إلغاء اشتراكك بنجاح</h2><p>لن تتلقى رسائل إعلانية من النشرة العامة لمنصة AN LINKS على البريد ${email}.</p></body></html>`,
    { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }
  );
}
