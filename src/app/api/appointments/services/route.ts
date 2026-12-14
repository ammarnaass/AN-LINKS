import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import {
  getCreatorServices,
  createCreatorService,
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
    const services = await getCreatorServices(session.user.id);
    return NextResponse.json({ success: true, services });
  } catch (error) {
    console.error("Fetch services error:", error);
    return NextResponse.json(
      { success: false, error: t.servicesFetchErr },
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
    const service = await createCreatorService(session.user.id, {
      title: body.title,
      description: body.description,
      durationMinutes: Number(body.durationMinutes) || 30,
      price: Number(body.price) || 0,
      currency: body.currency || "SAR",
      meetingType: body.meetingType || "ONLINE",
      meetingLocation: body.meetingLocation,
      bufferMinutes: body.bufferMinutes !== undefined ? Number(body.bufferMinutes) : 10,
      intakePrompt: body.intakePrompt,
      isActive: body.isActive !== false,
    });

    return NextResponse.json({ success: true, service }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("QUOTA_")) {
      return NextResponse.json(
        { success: false, error: error.message.replace(/^QUOTA_[A-Z_]+:\s*/, "") },
        { status: 403 }
      );
    }
    return safeCaughtErrorResponse(error, t.serviceCreateErr, 400, "Appointments services POST error", resolveApiLocale(req));
  }
}
