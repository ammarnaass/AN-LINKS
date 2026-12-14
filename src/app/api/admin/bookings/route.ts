import { NextRequest, NextResponse } from "next/server";
import {
  cancelBookingAsAdmin,
  listAdminBookingsOverview,
  requireAdminSession,
} from "@/features/admin/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { safeCaughtErrorResponse } from "@/shared/lib/safe-api-error";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAdminApiCopy } from "@/shared/i18n/utils/admin-api-i18n";

export async function GET(req: NextRequest) {
  const guard = await requireAdminSession(req);
  if (!guard.authorized) return guard.response;
  const t = getAdminApiCopy(resolveApiLocale(req));

  try {
    const url = new URL(req.url);
    const search = (url.searchParams.get("search") || "").trim();
    const statusFilter = (url.searchParams.get("status") || "ALL").toUpperCase();
    const data = await listAdminBookingsOverview(search, statusFilter);
    return NextResponse.json({ success: true, ...data });
  } catch (error) {
    console.error("Admin bookings GET error:", error);
    return NextResponse.json({ success: false, error: t.bookingsFetchErr }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const guard = await requireAdminSession(req);
  if (!guard.authorized) return guard.response;
  const t = getAdminApiCopy(resolveApiLocale(req));

  try {
    const body = await req.json();
    const { bookingId, action, cancelReason } = body;
    if (!bookingId || action !== "cancel") {
      return NextResponse.json({ success: false, error: t.bookingActionReq }, { status: 400 });
    }

    const updated = await cancelBookingAsAdmin(bookingId, cancelReason);
    if (!updated) {
      return NextResponse.json({ success: false, error: t.bookingNotFound }, { status: 404 });
    }

    return NextResponse.json({ success: true, booking: updated });
  } catch (error) {
    return safeCaughtErrorResponse(error, t.bookingUpdateErr, 400, "Admin bookings PATCH error", resolveApiLocale(req));
  }
}
