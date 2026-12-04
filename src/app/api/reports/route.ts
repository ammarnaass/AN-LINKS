import { NextRequest, NextResponse } from "next/server";
import prisma from "@/shared/db/prisma";
import { validateReportInput } from "@/features/bio";
import { truncateIp } from "@/shared/utils/bot-detector";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";

export async function POST(request: NextRequest) {
  try {
    const limited = await enforceRateLimitAsync(request, "reports_submit", {
      maxAttempts: 5,
      windowMs: 15 * 60 * 1000,
    });
    if (limited) return limited;

    const body = await request.json().catch(() => ({}));
    if (typeof body?.username !== "string" || typeof body?.reason !== "string") {
      return NextResponse.json(
        { success: false, error: "اسم المستخدم وسبب البلاغ مطلوبان" },
        { status: 400 }
      );
    }
    const validation = validateReportInput(body);

    if (!validation.valid) {
      return NextResponse.json(
        { success: false, error: validation.error },
        { status: 400 }
      );
    }

    const rawIp =
      request.headers.get("x-forwarded-for")?.split(",")[0] ||
      request.headers.get("x-real-ip") ||
      "";
    const reporterIp = truncateIp(rawIp);

    await prisma.report.create({
      data: {
        username: validation.username!,
        reason: validation.reason!,
        details: validation.details,
        reporterIp,
        status: "PENDING",
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: "شكراً لتعاونك، تم استلام البلاغ وسيتم مراجعته من قِبل الفريق.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Report submission error:", error);
    return NextResponse.json(
      { success: false, error: "حدث خطأ أثناء إرسال البلاغ. يرجى المحاولة لاحقاً." },
      { status: 500 }
    );
  }
}

