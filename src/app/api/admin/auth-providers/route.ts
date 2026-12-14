import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/features/admin/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import {
  getAdminOAuthProviders,
  updateOAuthProviderConfig,
  isValidOAuthProvider,
  recordAdminOAuthUpdateAuditLog,
} from "@/features/admin/server";
import { safeApiErrorResponse, safeCaughtErrorResponse } from "@/shared/lib/safe-api-error";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAdminApiCopy } from "@/shared/i18n/utils/admin-api-i18n";

export async function GET(request: NextRequest) {
  const guard = await requireAdminSession(request);
  if (!guard.authorized) return guard.response;
  const locale = resolveApiLocale(request);
  const t = getAdminApiCopy(locale);

  try {
    const providers = await getAdminOAuthProviders();
    return NextResponse.json({ success: true, providers }, { status: 200 });
  } catch (error) {
    return safeApiErrorResponse(error, t.adminOpErr, 500, "Admin auth-providers GET error", locale);
  }
}

/**
 * Updates and encrypts OAuth provider credentials for Google, Facebook, or Apple.
 */
export async function PUT(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;

  const guard = await requireAdminSession(request);
  if (!guard.authorized) return guard.response;
  const t = getAdminApiCopy(resolveApiLocale(request));

  try {
    const body = await request.json().catch(() => ({}));
    const provider = typeof body.provider === "string" ? body.provider.trim().toLowerCase() : "";

    if (!isValidOAuthProvider(provider)) {
      return NextResponse.json(
        { success: false, error: t.authProviderInvalid },
        { status: 400 }
      );
    }

    const providers = await updateOAuthProviderConfig({
      provider,
      isEnabled: Boolean(body.isEnabled),
      showWhenDisabled:
        typeof body.showWhenDisabled === "boolean" ? body.showWhenDisabled : undefined,
      clientId: typeof body.clientId === "string" ? body.clientId : undefined,
      clientSecret: typeof body.clientSecret === "string" ? body.clientSecret : undefined,
      extraConfig:
        body.extraConfig && typeof body.extraConfig === "object" ? body.extraConfig : undefined,
    });

    await recordAdminOAuthUpdateAuditLog({
      adminUserId: guard.user.id,
      provider,
      isEnabled: Boolean(body.isEnabled),
    });

    return NextResponse.json({
      success: true,
      message: t.authProviderSaved,
      providers,
    });
  } catch (err) {
    return safeCaughtErrorResponse(err, t.adminOpErr, 400, "Admin auth-providers PUT error", resolveApiLocale(request));
  }
}
