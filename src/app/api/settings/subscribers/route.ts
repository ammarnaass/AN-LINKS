import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { listCreatorSubscribersView, upsertManualCreatorSubscriber } from "@/features/settings/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getSettingsApiCopy } from "@/shared/i18n/utils/settings-api-i18n";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function GET(request: NextRequest) {
  const locale = resolveApiLocale(request);
  const t = getSettingsApiCopy(locale);
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const { searchParams } = request.nextUrl;
    const result = await listCreatorSubscribersView({
      creatorId: session.user.id,
      query: searchParams.get("q")?.trim() || "",
      statusFilter: searchParams.get("status")?.toUpperCase(),
      format: searchParams.get("format"),
      locale,
    });

    if ("csvContent" in result && result.csvContent) {
      return new NextResponse(result.csvContent, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="anlinks-subscribers.csv"',
          "Cache-Control": "no-store",
        },
      });
    }

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error("Fetch subscribers error:", error);
    return NextResponse.json({ success: false, error: t.subscribersFetchErr }, { status: 500 });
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
      return NextResponse.json({ success: false, error: t.invalidEmailReq }, { status: 400 });
    }

    const subscriber = await upsertManualCreatorSubscriber(session.user.id, email, name);
    return NextResponse.json({ success: true, message: t.subscriberAddedOk, subscriber });
  } catch (error) {
    console.error("Add subscriber error:", error);
    return NextResponse.json({ success: false, error: t.subscriberAddErr }, { status: 500 });
  }
}
