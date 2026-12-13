import { prisma } from "@/shared/db";
import { checkRateLimitAsync } from "@/shared/lib/rate-limiter";
import { signOAuth2faProof } from "./oauth-2fa.service";
import { markSessionRevokedInEdge } from "./session-revocation.service";

/** Verify pending OAuth 2FA session in DB, validate TOTP/backup proof, revoke on repeated failures, and sign cookie proof. */
export async function executeOAuth2faVerification(params: {
  userId: string;
  sessionToken: string;
  totpCode: string;
  ip: string | undefined;
  userAgent: string | undefined;
  verifyCode: (userId: string, code: string) => Promise<boolean>;
  logEvent: (userId: string, action: "2FA_FAILED" | "LOGIN", ip?: string, ua?: string, metadata?: Record<string, unknown>) => Promise<void>;
  copy: {
    oauthSuspendedOrExpired: string;
    oauth2faNotEnabled: string;
    oauth2faRateLimited: string;
    oauth2faBadCode: string;
    authConfigErr: string;
  };
}): Promise<{ status: number; body: Record<string, unknown>; proof?: string }> {
  const { userId, sessionToken, totpCode, ip, userAgent, verifyCode, logEvent, copy } = params;

  const [dbUser, dbSession] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { isSuspended: true, twoFactorAuth: { select: { isEnabled: true } } },
    }),
    prisma.userSession.findUnique({
      where: { sessionToken },
      select: { isActive: true, expiresAt: true },
    }),
  ]);
  const expired = dbSession?.expiresAt ? dbSession.expiresAt < new Date() : false;
  if (!dbUser || dbUser.isSuspended || !dbSession?.isActive || expired) {
    return { status: 401, body: { success: false, error: copy.oauthSuspendedOrExpired } };
  }
  if (!dbUser.twoFactorAuth?.isEnabled) {
    return { status: 400, body: { success: false, error: copy.oauth2faNotEnabled } };
  }

  const isValid = await verifyCode(userId, totpCode);
  if (!isValid) {
    await logEvent(userId, "2FA_FAILED", ip, userAgent).catch(() => {});
    const sessionFailBudget = await checkRateLimitAsync(`oauth_2fa_sess_fail:${sessionToken}`, {
      maxAttempts: 4,
      windowMs: 30 * 60 * 1000,
    });
    if (!sessionFailBudget.allowed) {
      await revokeOAuthSessionRecord(sessionToken);
      return { status: 401, body: { success: false, error: copy.oauth2faRateLimited } };
    }
    return { status: 403, body: { success: false, error: copy.oauth2faBadCode } };
  }

  const proof = signOAuth2faProof(userId, sessionToken);
  if (!proof) {
    console.error("[OAuth2FA] Missing auth signing secret; refusing to issue empty 2FA proof");
    return { status: 500, body: { success: false, error: copy.authConfigErr } };
  }

  await logEvent(userId, "LOGIN", ip, userAgent, { provider: "oauth_2fa" }).catch(() => {});
  return { status: 200, body: { success: true }, proof };
}

/** Deactivate DB session record and broadcast Edge revocation signal. */
export async function revokeOAuthSessionRecord(sessionToken: string): Promise<void> {
  await prisma.userSession
    ?.updateMany?.({ where: { sessionToken, isActive: true }, data: { isActive: false } })
    .catch(() => {});
  await markSessionRevokedInEdge(sessionToken).catch(() => {});
}
