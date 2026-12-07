import { NextRequest, NextResponse } from "next/server";
import prisma from "@/shared/db/prisma";
import { validateReportInput } from "@/features/bio";
import { truncateIp } from "@/shared/utils/bot-detector";
import { enforceRateLimitAsync, getClientIp } from "@/shared/lib/rate-limiter";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";

export async function POST(request: NextRequest) {
  const reqLocale = resolveApiLocale(request);
  try {
    const limited = await enforceRateLimitAsync(request, "reports_submit", {
      maxAttempts: 5,
      windowMs: 15 * 60 * 1000,
    });
    if (limited) return limited;

    const body = await request.json().catch(() => ({}));
    if (typeof body?.username !== "string" || typeof body?.reason !== "string") {
      return NextResponse.json(
        {
          success: false,
          error:
            reqLocale === "en"
              ? "Username and report reason are required"
              : reqLocale === "fr"
              ? "Le nom d'utilisateur et le motif sont requis"
              : "اسم المستخدم وسبب البلاغ مطلوبان",
        },
        { status: 400 }
      );
    }
    const validation = validateReportInput(body, reqLocale);

    if (!validation.valid) {
      return NextResponse.json(
        { success: false, error: validation.error },
        { status: 400 }
      );
    }

    const reporterIp = truncateIp(getClientIp(request));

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
        message:
          reqLocale === "en"
            ? "Thank you. Your report has been received and will be reviewed by our team."
            : reqLocale === "fr"
            ? "Merci. Votre signalement a été reçu et sera examiné par notre équipe."
            : "شكراً لتعاونك، تم استلام البلاغ وسيتم مراجعته من قِبل الفريق.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Report submission error:", error);
    return NextResponse.json(
      {
        success: false,
        error:
          reqLocale === "en"
            ? "Failed to submit report. Please try again later."
            : reqLocale === "fr"
            ? "Échec de l'envoi du signalement. Réessayez plus tard."
            : "حدث خطأ أثناء إرسال البلاغ. يرجى المحاولة لاحقاً.",
      },
      { status: 500 }
    );
  }
}

