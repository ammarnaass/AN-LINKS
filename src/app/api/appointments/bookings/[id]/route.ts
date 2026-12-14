import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { normalizeTimezone } from "@/features/appointments";
import {
  updateCreatorBookingStatus,
  dispatchBookingSideEffects,
  findCreatorNotificationProfile,
} from "@/features/appointments/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { safeCaughtErrorResponse } from "@/shared/lib/safe-api-error";
import { getStudioApiCopy } from "@/shared/i18n/utils/studio-api-i18n";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const locale = resolveApiLocale(req);
  const t = getStudioApiCopy(locale);

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json();

    if (body.status !== "COMPLETED" && body.status !== "CANCELLED") {
      return NextResponse.json(
        { success: false, error: t.bookingStatusInvalid },
        { status: 400 }
      );
    }

    const updated = await updateCreatorBookingStatus(
      session.user.id,
      id,
      body.status,
      body.cancelReason
    );

    if (body.status === "CANCELLED") {
      const creator = await findCreatorNotificationProfile(session.user.id);
      const mailLocale = (updated as { preferredLocale?: string | null }).preferredLocale || creator?.preferredLocale || locale;
      const tMail = getStudioApiCopy(resolveApiLocale(req, mailLocale));

      await dispatchBookingSideEffects({
        kind: "cancelled",
        bookingId: updated.id,
        clientName: updated.clientName,
        clientEmail: updated.clientEmail,
        clientPhone: updated.clientPhone,
        whatsappEnabled: Boolean(creator?.profile?.whatsappAlertsEnabled),
        creatorEmail: creator?.email,
        creatorName: creator?.profile?.displayName || creator?.username || tMail.consultantFallback,
        serviceTitle: updated.service?.title || tMail.consultationFallback,
        meetingUrl: updated.meetingUrl,
        startTime: updated.startTime,
        endTime: updated.endTime,
        creatorTimezone: normalizeTimezone(creator?.profile?.timezone),
        cancelReason: updated.cancelReason,
        locale: mailLocale,
      }).catch((err) => console.error("Creator cancel side effects error:", err));
    }

    return NextResponse.json({ success: true, booking: updated });
  } catch (error) {
    return safeCaughtErrorResponse(error, t.bookingStatusUpdateErr, 400, "Appointment booking PATCH error", locale);
  }
}
