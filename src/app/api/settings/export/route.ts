import { NextRequest, NextResponse } from "next/server";
import { getServerAuthStatus } from "@/features/auth/server";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { exportCreatorAccountData } from "@/features/settings/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getSettingsApiCopy } from "@/shared/i18n/utils/settings-api-i18n";

export async function GET(req: NextRequest) {
  const t = getSettingsApiCopy(resolveApiLocale(req));
  try {
    const auth = await getServerAuthStatus();
    if (!auth.isAuthenticated || !auth.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const limited = await enforceRateLimitAsync(
      req,
      "settings_export",
      { maxAttempts: 10, windowMs: 10 * 60 * 1000 },
      auth.user.id
    );
    if (limited) return limited;

    const format = new URL(req.url).searchParams.get("format") || "json";
    const exported = await exportCreatorAccountData(auth.user.id, format);
    if (!exported) return NextResponse.json({ success: false, error: t.userNotFound }, { status: 404 });

    return new NextResponse(exported.payload, {
      headers: {
        "Content-Type": exported.contentType,
        "Content-Disposition": `attachment; filename="${exported.filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Export error:", error);
    return NextResponse.json({ success: false, error: t.exportErr }, { status: 500 });
  }
}
