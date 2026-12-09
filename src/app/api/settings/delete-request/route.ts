import { NextRequest, NextResponse } from "next/server";
import { verifyPassword } from "@/shared/lib/password";
import { getServerAuthStatus } from "@/features/auth/server/session-guard";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { prisma } from "@/shared/db";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { verifyTwoFactorCodeOrBackup } from "@/features/settings/server/two-factor.service";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getSettingsApiCopy } from "@/shared/i18n/utils/settings-api-i18n";

export async function GET(req: NextRequest) {
  const t = getSettingsApiCopy(resolveApiLocale(req));
  try {
    const auth = await getServerAuthStatus();
    if (!auth.isAuthenticated || !auth.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const recentRequest = await prisma.securityAuditLog.findFirst({
      where: {
        userId: auth.user.id,
        eventType: "ACCOUNT_DELETION_REQUESTED",
        createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    });

    return NextResponse.json({
      success: true,
      pending: Boolean(recentRequest),
      requestedAt: recentRequest?.createdAt?.toISOString() ?? null,
    });
  } catch {
    return NextResponse.json({ success: false, error: t.deleteStatusErr }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const t = getSettingsApiCopy(resolveApiLocale(req));

  const rateLimit = await enforceRateLimitAsync(req, "account_delete_request", {
    maxAttempts: 5,
    windowMs: 60 * 60 * 1000,
  });
  if (rateLimit) return rateLimit;

  try {
    const auth = await getServerAuthStatus();
    if (!auth.isAuthenticated || !auth.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const userLimited = await enforceRateLimitAsync(
      req,
      "account_delete_request_user",
      { maxAttempts: 5, windowMs: 60 * 60 * 1000 },
      auth.user.id
    );
    if (userLimited) return userLimited;

    const body = await req.json().catch(() => ({}));
    const currentPassword = typeof body?.currentPassword === "string" ? body.currentPassword : "";

    const user = await prisma.user.findUnique({
      where: { id: auth.user.id },
      select: {
        id: true,
        email: true,
        username: true,
        passwordHash: true,
        twoFactorAuth: { select: { isEnabled: true } },
      },
    });
    if (!user) {
      return NextResponse.json({ success: false, error: t.accountNotFound }, { status: 404 });
    }

    if (user.passwordHash) {
      if (!currentPassword) {
        return NextResponse.json(
          { success: false, error: t.deletePassReq },
          { status: 400 }
        );
      }
      const passwordOk = await verifyPassword(currentPassword, user.passwordHash);
      if (!passwordOk) {
        return NextResponse.json(
          { success: false, error: t.deletePassWrong },
          { status: 403 }
        );
      }
    } else if (user.twoFactorAuth?.isEnabled) {
      const codeOk = await verifyTwoFactorCodeOrBackup(user.id, currentPassword);
      if (!codeOk) {
        return NextResponse.json(
          { success: false, error: t.delete2faReq },
          { status: 403 }
        );
      }
    } else if (currentPassword.trim().toLowerCase() !== user.username.toLowerCase()) {
      return NextResponse.json(
        { success: false, error: t.deleteUsernameReq },
        { status: 400 }
      );
    }

    const recentRequest = await prisma.securityAuditLog.findFirst({
      where: {
        userId: user.id,
        eventType: "ACCOUNT_DELETION_REQUESTED",
        createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      },
      select: { id: true },
    });

    if (!recentRequest) {
      await prisma.securityAuditLog.create({
        data: {
          userId: user.id,
          eventType: "ACCOUNT_DELETION_REQUESTED",
          details: {
            username: user.username,
            requestedAt: new Date().toISOString(),
          },
        },
      });
    }

    return NextResponse.json({
      success: true,
      message: t.deleteSavedOk,
    });
  } catch (err) {
    console.error("Account deletion request error:", err);
    return NextResponse.json(
      { success: false, error: t.deleteSaveErr },
      { status: 500 }
    );
  }
}
