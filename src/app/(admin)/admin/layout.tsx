import React from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getServerAuthStatus } from "@/features/auth/server/session-guard";
import { hasNextAuthSessionCookie } from "@/features/auth/server/auth-constants";

async function hasSessionCookie(): Promise<boolean> {
  try {
    const store = await cookies();
    return hasNextAuthSessionCookie(store);
  } catch {
    return false;
  }
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const auth = await getServerAuthStatus();
  if (!auth.isAuthenticated || !auth.user) {
    if (auth.requires2fa) {
      redirect("/login?verify2fa=1&callbackUrl=%2Fadmin");
    }
    if (await hasSessionCookie()) {
      redirect("/api/auth/clear-session?callbackUrl=%2Fadmin");
    }
    redirect("/login?callbackUrl=%2Fadmin");
  }
  if (!auth.isAdmin) {
    redirect("/dashboard");
  }
  return <>{children}</>;
}
