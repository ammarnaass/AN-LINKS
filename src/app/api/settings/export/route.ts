import { NextRequest, NextResponse } from "next/server";
import { getServerAuthStatus } from "@/features/auth/server/session-guard";
import { prisma } from "@/shared/db";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { escapeCsvCell } from "@/shared/utils/csv";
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

    const { searchParams } = new URL(req.url);
    const format = searchParams.get("format") || "json";

    const user = await prisma.user.findUnique({
      where: { id: auth.user.id },
      select: {
        id: true,
        email: true,
        username: true,
        createdAt: true,
        profile: {
          select: {
            displayName: true,
            bio: true,
            avatarUrl: true,
            phone: true,
            location: true,
            seoIndexing: true,
            themeKey: true,
            accentColor: true,
            buttonStyle: true,
            borderRadius: true,
            font: true,
            backgroundType: true,
            customBackground: true,
            buttonShadow: true,
            socialPosition: true,
            cardStyle: true,
            layoutMode: true,
            bgOverlayOpacity: true,
            isPublished: true,
            customDomain: true,
            domainVerified: true,
            timezone: true,
            newsletterEnabled: true,
          },
        },
        links: { orderBy: { position: "asc" }, take: 500 },
        socials: { orderBy: { position: "asc" }, take: 100 },
      },
    });

    if (!user) {
      return NextResponse.json({ success: false, error: t.userNotFound }, { status: 404 });
    }

    const dateStr = new Date().toISOString().split("T")[0];

    if (format === "csv") {
      const headers = ["Title", "URL", "Type", "Clicks", "Active", "Created At"];
      const rows = user.links.map((link) => [
        escapeCsvCell(link.title),
        escapeCsvCell(link.url),
        escapeCsvCell(link.type || "LINK"),
        escapeCsvCell(link.clicksCount || 0),
        escapeCsvCell(link.isActive ? "Yes" : "No"),
        escapeCsvCell(link.createdAt.toISOString()),
      ]);

      const csvContent = "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");

      return new NextResponse(csvContent, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="anlinks-${user.username}-${dateStr}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const exportData = {
      exportDate: new Date().toISOString(),
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        createdAt: user.createdAt,
      },
      profile: user.profile,
      links: user.links,
      socials: user.socials,
    };

    return new NextResponse(JSON.stringify(exportData, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="anlinks-${user.username}-${dateStr}.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Export error:", error);
    return NextResponse.json({ success: false, error: t.exportErr }, { status: 500 });
  }
}
