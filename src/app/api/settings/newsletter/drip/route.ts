import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import {
  createDripStep,
  deleteDripStep,
  listCreatorDripSteps,
} from "@/features/newsletter/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { safeApiErrorResponse, safeCaughtErrorResponse } from "@/shared/lib/safe-api-error";
import { getSettingsApiCopy } from "@/shared/i18n/utils/settings-api-i18n";

export async function GET(req: NextRequest) {
  const locale = resolveApiLocale(req);
  const t = getSettingsApiCopy(locale);
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
  }
  try {
    const steps = await listCreatorDripSteps(session.user.id);
    return NextResponse.json({ success: true, steps });
  } catch (error) {
    return safeApiErrorResponse(error, t.newsletterFetchErr, 500, "Settings newsletter drip GET error", locale);
  }
}

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const t = getSettingsApiCopy(resolveApiLocale(req));

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
  }
  try {
    const body = await req.json();
    const step = await createDripStep({
      creatorId: session.user.id,
      delayDays: Number(body.delayDays),
      subject: String(body.subject || ""),
      body: String(body.body || ""),
    });
    return NextResponse.json({ success: true, step });
  } catch (err: unknown) {
    return safeCaughtErrorResponse(err, t.dripSaveErr, 400, "Settings newsletter drip POST error", resolveApiLocale(req));
  }
}

export async function DELETE(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const t = getSettingsApiCopy(resolveApiLocale(req));

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
  }
  const id = req.nextUrl.searchParams.get("id") || "";
  if (!id) {
    return NextResponse.json({ success: false, error: t.dripIdReq }, { status: 400 });
  }
  try {
    await deleteDripStep(session.user.id, id);
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return safeCaughtErrorResponse(err, t.dripDeleteErr, 400, "Settings newsletter drip DELETE error", resolveApiLocale(req));
  }
}
