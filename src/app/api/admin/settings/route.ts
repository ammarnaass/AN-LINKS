import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/features/admin/server/admin.guard";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { getPlatformSettingsAsync, updatePlatformSettingsAsync } from "@/features/admin/services/admin.service";

export async function GET() {
  const guard = await requireAdminSession();
  if (!guard.authorized) return guard.response;

  const settings = await getPlatformSettingsAsync();
  return NextResponse.json({ success: true, settings }, { status: 200 });
}

export async function PATCH(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;

  const guard = await requireAdminSession();
  if (!guard.authorized) return guard.response;

  try {
    const body = await request.json().catch(() => ({}));
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ success: false, error: "صيغة البيانات غير صالحة" }, { status: 400 });
    }
    const cleanPartial: Record<string, unknown> = {};
    if (typeof body.siteName === "string" && body.siteName.trim()) cleanPartial.siteName = body.siteName.trim().slice(0, 80);
    if (typeof body.supportEmail === "string" && body.supportEmail.includes("@")) cleanPartial.supportEmail = body.supportEmail.trim().slice(0, 120);
    if (typeof body.canonicalDomain === "string" && body.canonicalDomain.trim()) cleanPartial.canonicalDomain = body.canonicalDomain.trim().slice(0, 120);
    if (typeof body.maintenanceMode === "boolean") cleanPartial.maintenanceMode = body.maintenanceMode;
    if (typeof body.maintenanceMessage === "string") cleanPartial.maintenanceMessage = body.maintenanceMessage.trim().slice(0, 300);
    if (typeof body.allowRegistration === "boolean") cleanPartial.allowRegistration = body.allowRegistration;
    if (typeof body.rateLimitMaxAttempts === "number" && Number.isFinite(body.rateLimitMaxAttempts)) {
      cleanPartial.rateLimitMaxAttempts = Math.max(3, Math.min(100, Math.round(body.rateLimitMaxAttempts)));
    }
    const result = await updatePlatformSettingsAsync(cleanPartial);
    return NextResponse.json(
      { success: true, message: "تم تحديث إعدادات المنصة بنجاح", settings: result.settings },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { success: false, error: "فشل في معالجة طلب تحديث الإعدادات" },
      { status: 400 }
    );
  }
}
