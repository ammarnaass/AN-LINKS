import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import {
  updateCreatorService,
  deleteOrArchiveCreatorService,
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
  const t = getStudioApiCopy(resolveApiLocale(req));

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json();

    const updated = await updateCreatorService(session.user.id, id, body);
    return NextResponse.json({ success: true, service: updated });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("QUOTA_")) {
      return NextResponse.json(
        { success: false, error: error.message.replace(/^QUOTA_[A-Z_]+:\s*/, "") },
        { status: 403 }
      );
    }
    return safeCaughtErrorResponse(error, t.serviceUpdateErr, 400, "Appointments service PATCH error", resolveApiLocale(req));
  }
}

export async function DELETE(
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
    const result = await deleteOrArchiveCreatorService(session.user.id, id);
    const archivedMsg =
      locale === "en"
        ? "Service archived to preserve historical booking records"
        : locale === "fr"
          ? "Service archivé pour préserver l'historique des rendez-vous"
          : "تم أرشفة الخدمة لحفظ سجل المواعيد التاريخية المرتبطة بها";
    const deletedMsg =
      locale === "en" ? "Service deleted successfully" : locale === "fr" ? "Service supprimé" : "تم حذف الخدمة بنجاح";
    return NextResponse.json({
      success: true,
      archived: result.archived,
      message: result.archived ? archivedMsg : deletedMsg,
    });
  } catch (error) {
    return safeCaughtErrorResponse(error, t.serviceDeleteErr, 400, "Appointments service DELETE error", locale);
  }
}
