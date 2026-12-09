import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import {
  getCreatorBookingsOverview,
  getCreatorServices,
  getCreatorAvailabilityConfig,
  getCreatorAppointmentQuota,
} from "@/features/appointments/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getStudioApiCopy } from "@/shared/i18n/utils/studio-api-i18n";

export async function GET(req: NextRequest) {
  const t = getStudioApiCopy(resolveApiLocale(req));
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const creatorId = session.user.id;

    const [{ bookings, stats }, services, availConfig, quota] = await Promise.all([
      getCreatorBookingsOverview(creatorId),
      getCreatorServices(creatorId),
      getCreatorAvailabilityConfig(creatorId),
      getCreatorAppointmentQuota(creatorId),
    ]);

    return NextResponse.json({
      success: true,
      stats,
      bookings,
      services,
      availability: availConfig.availability,
      timezone: availConfig.timezone,
      exceptions: availConfig.exceptions,
      quota,
    });
  } catch (error) {
    console.error("Appointments overview error:", error);
    return NextResponse.json(
      { success: false, error: t.overviewFetchErr },
      { status: 500 }
    );
  }
}
