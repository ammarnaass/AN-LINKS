import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { prisma } from "@/shared/db";
import { buildUserAnalyticsSummary } from "@/features/analytics/server";
import { normalizeLocale, toIntlLocale } from "@/shared/i18n/utils/direction";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getStudioApiCopy } from "@/shared/i18n/utils/studio-api-i18n";

export async function GET(request: NextRequest) {
  const t = getStudioApiCopy(resolveApiLocale(request));
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { username: true, role: true },
    });
    if (!user) {
      return NextResponse.json({ success: false, error: t.userNotFound }, { status: 404 });
    }

    const rawRange = Number(request.nextUrl.searchParams.get("range"));
    const rangeDays = rawRange === 7 || rawRange === 30 ? rawRange : 14;
    const intlLocale = toIntlLocale(
      normalizeLocale(request.nextUrl.searchParams.get("locale") || request.cookies.get("anlinks_locale")?.value)
    );

    const summary = await buildUserAnalyticsSummary({
      userId: session.user.id,
      username: user.username,
      userRole: user.role,
      rangeDays,
      intlLocale,
    });
    return NextResponse.json({ success: true, analytics: summary });
  } catch (error) {
    console.error("User analytics fetch error:", error);
    return NextResponse.json({ success: false, error: t.analyticsFetchErr }, { status: 500 });
  }
}
