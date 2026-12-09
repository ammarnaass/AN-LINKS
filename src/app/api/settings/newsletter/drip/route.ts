import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import {
  createDripStep,
  deleteDripStep,
  listCreatorDripSteps,
} from "@/features/newsletter/server/email-drip.service";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getSettingsApiCopy } from "@/shared/i18n/utils/settings-api-i18n";

export async function GET(req: NextRequest) {
  const t = getSettingsApiCopy(resolveApiLocale(req));
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
  }
  const steps = await listCreatorDripSteps(session.user.id);
  return NextResponse.json({ success: true, steps });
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
    const msg = err instanceof Error ? err.message : t.dripSaveErr;
    return NextResponse.json({ success: false, error: msg }, { status: 400 });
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
    const msg = err instanceof Error ? err.message : t.dripDeleteErr;
    return NextResponse.json({ success: false, error: msg }, { status: 400 });
  }
}
