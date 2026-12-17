import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/features/admin/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { getPlatformSettingsAsync, updatePlatformSettingsAsync } from "@/features/admin/server";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAdminApiCopy } from "@/shared/i18n/utils/admin-api-i18n";

export async function GET(request: NextRequest) {
  const guard = await requireAdminSession(request);
  if (!guard.authorized) return guard.response;
  const locale = resolveApiLocale(request);
  const t = getAdminApiCopy(locale);

  try {
    const settings = await getPlatformSettingsAsync();
    return NextResponse.json({ success: true, settings }, { status: 200 });
  } catch (error) {
    return safeApiErrorResponse(error, t.adminOpErr, 500, "Admin settings GET error", locale);
  }
}

export async function PATCH(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;

  const guard = await requireAdminSession(request);
  if (!guard.authorized) return guard.response;
  const t = getAdminApiCopy(resolveApiLocale(request));

  try {
    const body = await request.json().catch(() => ({}));
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ success: false, error: t.invalidPayload }, { status: 400 });
    }
    const cleanPartial: Record<string, unknown> = {};
    if (typeof body.siteName === "string" && body.siteName.trim()) cleanPartial.siteName = body.siteName.trim().slice(0, 80);
    if (typeof body.supportEmail === "string" && body.supportEmail.includes("@")) cleanPartial.supportEmail = body.supportEmail.trim().slice(0, 120);
    if (typeof body.canonicalDomain === "string" && body.canonicalDomain.trim()) cleanPartial.canonicalDomain = body.canonicalDomain.trim().slice(0, 120);
    if (typeof body.maintenanceMode === "boolean") cleanPartial.maintenanceMode = body.maintenanceMode;
    if (typeof body.maintenanceMessage === "string") cleanPartial.maintenanceMessage = body.maintenanceMessage.trim().slice(0, 300);
    if (typeof body.allowRegistration === "boolean") cleanPartial.allowRegistration = body.allowRegistration;
    if (typeof body.autoDetectVisitorCurrency === "boolean") {
      cleanPartial.autoDetectVisitorCurrency = body.autoDetectVisitorCurrency;
    }
    if (typeof body.rateLimitMaxAttempts === "number" && Number.isFinite(body.rateLimitMaxAttempts)) {
      cleanPartial.rateLimitMaxAttempts = Math.max(3, Math.min(100, Math.round(body.rateLimitMaxAttempts)));
    }
    const result = await updatePlatformSettingsAsync(cleanPartial);
    return NextResponse.json(
      { success: true, message: t.settingsUpdated, settings: result.settings },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { success: false, error: t.settingsUpdateErr },
      { status: 400 }
    );
  }
}
