import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { prisma } from "@/shared/db";
import { enforceRateLimitAsync } from "@/lib/rate-limiter";
import { escapeCsvCell } from "@/shared/utils/csv";

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
    }

    const limited = await enforceRateLimitAsync(
      req,
      "settings_export",
      { maxAttempts: 10, windowMs: 10 * 60 * 1000 },
      session.user.id
    );
    if (limited) return limited;

    const { searchParams } = new URL(req.url);
    const format = searchParams.get("format") || "json";

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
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
      return NextResponse.json({ success: false, error: "المستخدم غير موجود" }, { status: 404 });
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
    return NextResponse.json({ success: false, error: "فشل تصدير البيانات" }, { status: 500 });
  }
}
