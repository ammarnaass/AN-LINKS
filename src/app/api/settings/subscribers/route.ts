import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { prisma } from "@/shared/db";
import { escapeCsvCell } from "@/shared/utils/csv";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getSettingsApiCopy } from "@/shared/i18n/utils/settings-api-i18n";

const SUB_CSV = {
  ar: { header: "البريد الإلكتروني,الاسم,المصدر,الحالة,تاريخ الاشتراك", fallbackName: "مشترك" },
  en: { header: "Email,Name,Source,Status,Subscribed At", fallbackName: "Subscriber" },
  fr: { header: "E-mail,Nom,Source,Statut,Date d'inscription", fallbackName: "Abonné" },
} as const;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function GET(request: NextRequest) {
  const locale = resolveApiLocale(request);
  const t = getSettingsApiCopy(locale);
  const csvCopy = SUB_CSV[locale];
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const { searchParams } = request.nextUrl;
    const query = searchParams.get("q")?.trim() || "";
    const statusFilter = searchParams.get("status")?.toUpperCase();
    const format = searchParams.get("format");

    const where: {
      creatorId: string;
      status?: string;
      OR?: Array<{ email?: { contains: string; mode: "insensitive" }; name?: { contains: string; mode: "insensitive" } }>;
    } = {
      creatorId: session.user.id,
    };

    if (statusFilter === "ACTIVE" || statusFilter === "UNSUBSCRIBED") {
      where.status = statusFilter;
    }

    if (query) {
      where.OR = [
        { email: { contains: query, mode: "insensitive" } },
        { name: { contains: query, mode: "insensitive" } },
      ];
    }

    const subscribers = await prisma.creatorSubscriber.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 500,
    });

    if (format === "csv") {
      const header = csvCopy.header;
      const rows = subscribers.map((sub) =>
        [
          escapeCsvCell(sub.email),
          escapeCsvCell(sub.name || csvCopy.fallbackName),
          escapeCsvCell(sub.source || "bio_page"),
          escapeCsvCell(sub.status || "ACTIVE"),
          escapeCsvCell(sub.createdAt.toISOString()),
        ].join(",")
      );
      const csvContent = `\uFEFF${[header, ...rows].join("\n")}`;

      return new NextResponse(csvContent, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="anlinks-subscribers.csv"',
          "Cache-Control": "no-store",
        },
      });
    }

    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const [total, active, unsubscribed, thisMonth] = await Promise.all([
      prisma.creatorSubscriber.count({ where: { creatorId: session.user.id } }),
      prisma.creatorSubscriber.count({ where: { creatorId: session.user.id, status: "ACTIVE" } }),
      prisma.creatorSubscriber.count({ where: { creatorId: session.user.id, status: "UNSUBSCRIBED" } }),
      prisma.creatorSubscriber.count({
        where: { creatorId: session.user.id, createdAt: { gte: startOfMonth } },
      }),
    ]);

    return NextResponse.json({
      success: true,
      subscribers,
      stats: { total, active, unsubscribed, thisMonth },
    });
  } catch (error) {
    console.error("Fetch subscribers error:", error);
    return NextResponse.json(
      { success: false, error: t.subscribersFetchErr },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;
  const t = getSettingsApiCopy(resolveApiLocale(request));

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const name = typeof body.name === "string" ? body.name.trim() : null;

    if (!email || !EMAIL_REGEX.test(email)) {
      return NextResponse.json(
        { success: false, error: t.invalidEmailReq },
        { status: 400 }
      );
    }

    const subscriber = await prisma.creatorSubscriber.upsert({
      where: {
        creatorId_email: {
          creatorId: session.user.id,
          email,
        },
      },
      update: {
        name: name || undefined,
        status: "ACTIVE",
      },
      create: {
        creatorId: session.user.id,
        email,
        name,
        source: "manual",
        status: "ACTIVE",
      },
    });

    return NextResponse.json({
      success: true,
      message: t.subscriberAddedOk,
      subscriber,
    });
  } catch (error) {
    console.error("Add subscriber error:", error);
    return NextResponse.json(
      { success: false, error: t.subscriberAddErr },
      { status: 500 }
    );
  }
}
