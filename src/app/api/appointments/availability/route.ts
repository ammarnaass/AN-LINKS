import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import {
  getCreatorAvailabilityConfig,
  saveCreatorAvailability,
  addCreatorAvailabilityException,
  deleteCreatorAvailabilityException,
} from "@/features/appointments/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { safeCaughtErrorResponse } from "@/shared/lib/safe-api-error";
import { getStudioApiCopy } from "@/shared/i18n/utils/studio-api-i18n";

export async function GET(req: NextRequest) {
  const t = getStudioApiCopy(resolveApiLocale(req));
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const config = await getCreatorAvailabilityConfig(session.user.id);
    return NextResponse.json({ success: true, ...config });
  } catch (error) {
    console.error("Fetch availability error:", error);
    return NextResponse.json(
      { success: false, error: t.availFetchErr },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const t = getStudioApiCopy(resolveApiLocale(req));

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const body = await req.json();

    if (body.action === "add_exception") {
      const exception = await addCreatorAvailabilityException(
        session.user.id,
        body.date,
        body.reason
      );
      return NextResponse.json({ success: true, exception }, { status: 201 });
    }

    if (!Array.isArray(body.rules)) {
      return NextResponse.json(
        { success: false, error: t.availListInvalid },
        { status: 400 }
      );
    }

    const rules = await saveCreatorAvailability(
      session.user.id,
      body.rules,
      body.timezone
    );
    return NextResponse.json({ success: true, availability: rules });
  } catch (error) {
    return safeCaughtErrorResponse(error, t.availSaveErr, 400, "Appointments availability POST error", resolveApiLocale(req));
  }
}

export async function DELETE(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const t = getStudioApiCopy(resolveApiLocale(req));

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const exceptionId = new URL(req.url).searchParams.get("exceptionId");
    if (!exceptionId) {
      return NextResponse.json({ success: false, error: t.holidayIdReq }, { status: 400 });
    }

    await deleteCreatorAvailabilityException(session.user.id, exceptionId);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete exception error:", error);
    return NextResponse.json(
      { success: false, error: t.holidayDeleteErr },
      { status: 500 }
    );
  }
}
