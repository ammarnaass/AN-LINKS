"use client";

import { useEffect } from "react";
import { useSession } from "next-auth/react";

export interface CurrentUserData {
  id?: string;
  username?: string;
  name?: string | null;
  email?: string | null;
  emailVerified?: string | null;
  image?: string | null;
  role?: string;
}

export interface CurrentUserResult {
  session: unknown;
  user: CurrentUserData | null;
  isAuthenticated: boolean;
  isGuest: boolean;
  isLoading: boolean;
  role: string;
  isAdmin: boolean;
  isOwner: (targetUsername?: string | null) => boolean;
}

const LEGACY_STORAGE_KEY = "an_auth_session";

/**
 * Scrubs any legacy localStorage cache entry so client storage can never spoof auth state.
 */
export function clearAuthCache(): void {
  if (typeof window !== "undefined") {
    try {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch {
      // ignore storage access errors
    }
  }
}

/**
 * Retained for API compatibility with callers; relies strictly on server-verified NextAuth session.
 */
export function setAuthCache(_user: CurrentUserData): void {
  void _user;
  clearAuthCache();
}

export function getCachedAuthUser(): CurrentUserData | null {
  return null;
}

export function useCurrentUser(): CurrentUserResult {
  useEffect(() => {
    clearAuthCache();
  }, []);

  const session = useSession();
  const liveUser = (session?.data?.user as CurrentUserData) || null;
  const isLiveAuth = session?.status === "authenticated" && Boolean(liveUser);
  const isLoading = session?.status === "loading";

  const activeUser = isLiveAuth ? liveUser : null;
  const isAuthenticated = isLiveAuth;
  const isSystemAdmin = activeUser?.role?.toUpperCase() === "ADMIN";
  const role = isSystemAdmin ? "ADMIN" : activeUser?.role || "USER";
  const isAdmin = isSystemAdmin;
  const isGuest = !isAuthenticated && !isLoading;

  const isOwner = (targetUsername?: string | null): boolean => {
    if (!isAuthenticated || !activeUser?.username || !targetUsername) return false;
    return activeUser.username.trim().toLowerCase() === targetUsername.trim().toLowerCase();
  };

  return {
    session: session?.data,
    user: activeUser,
    isAuthenticated,
    isGuest,
    isLoading,
    role,
    isAdmin,
    isOwner,
  };
}

export const useAuthStatus = useCurrentUser;

