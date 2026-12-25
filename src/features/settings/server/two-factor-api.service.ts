import type { getSettingsApiCopy } from "@/shared/i18n/utils/settings-api-i18n";
import {
  disableTwoFactor,
  setupTwoFactor,
  verifyAndEnableTwoFactor,
} from "./two-factor.service";

type SettingsApiCopy = ReturnType<typeof getSettingsApiCopy>;

export interface TwoFactorActionOutcome {
  status: number;
  payload: unknown;
}

/** Dispatch a 2FA setup/verify/disable action for an authenticated user. */
export async function handleTwoFactorAction(params: {
  userId: string;
  sessionToken?: string;
  body: Record<string, unknown>;
  ip: string;
  ua?: string;
  t: SettingsApiCopy;
}): Promise<TwoFactorActionOutcome> {
  const { userId, sessionToken, body, ip, ua, t } = params;
  const { action, token, password } = body as {
    action?: string;
    token?: string;
    password?: unknown;
  };

  if (action === "setup") {
    const setupData = await setupTwoFactor(userId);
    return { status: 200, payload: { success: true, data: setupData } };
  }

  if (action === "verify") {
    if (!token) throw new Error(t.twoFaErr);
    const result = await verifyAndEnableTwoFactor(userId, token, ip, ua, sessionToken ?? undefined);
    return { status: 200, payload: result };
  }

  if (action === "disable") {
    const credential =
      typeof password === "string"
        ? password
        : typeof token === "string"
          ? token
          : "";
    const result = await disableTwoFactor(userId, credential, ip, ua);
    return { status: 200, payload: result };
  }

  return { status: 400, payload: { success: false, error: t.unknownAction } };
}
