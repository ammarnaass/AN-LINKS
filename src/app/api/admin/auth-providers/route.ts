import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/features/admin/server/admin.guard";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import {
  getAdminOAuthProviders,
  updateOAuthProviderConfig,
  isValidOAuthProvider,
} from "@/features/admin/services/oauth-settings.service";
import { prisma } from "@/shared/db";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAdminApiCopy } from "@/shared/i18n/utils/admin-api-i18n";

export async function GET(request: NextRequest) {
  const guard = await requireAdminSession(request);
  if (!guard.authorized) return guard.response;

  const providers = await getAdminOAuthProviders();
  return NextResponse.json({ success: true, providers }, { status: 200 });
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

    await prisma.securityAuditLog
      .create({
        data: {
          userId: guard.user.id,
          eventType: "ADMIN_OAUTH_PROVIDER_UPDATE",
          details: { provider, isEnabled: Boolean(body.isEnabled) },
        },
      })
      .catch(() => {});

    return NextResponse.json({
      success: true,
      message: t.authProviderSaved,
      providers,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : t.adminOpErr;
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
