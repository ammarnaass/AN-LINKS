"use client";

import { signOut } from "next-auth/react";
import { cancelOAuth2faSession } from "../services/auth-flows.client";
import { clearAuthCache } from "./useCurrentUser";

/** Clears local auth cache, revokes pending OAuth 2FA state, and signs out. */
export function useLogoutAction() {
  const performLogout = async (onBefore?: () => void) => {
    onBefore?.();
    clearAuthCache();
    await cancelOAuth2faSession();
    await signOut({ callbackUrl: "/login" });
  };

  return { performLogout };
}
