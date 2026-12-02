import React from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getServerAuthStatus } from "@/features/auth/server/session-guard";
import { hasNextAuthSessionCookie } from "@/features/auth/server/auth-constants";
import { DashboardShell } from "@/features/dashboard";

async function hasSessionCookie(): Promise<boolean> {
  try {
    const store = await cookies();
    return hasNextAuthSessionCookie(store);
  } catch {
    return false;
  }
}

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const auth = await getServerAuthStatus();
  if (!auth.isAuthenticated) {
    if (auth.requires2fa) {
      redirect("/login?verify2fa=1&callbackUrl=%2Fdashboard");
    }
    if (await hasSessionCookie()) {
      redirect("/api/auth/clear-session?callbackUrl=%2Fdashboard");
    }
    redirect("/login?callbackUrl=%2Fdashboard");
  }
  return <DashboardShell>{children}</DashboardShell>;
}
