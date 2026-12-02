import React from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getServerAuthStatus } from "@/features/auth/server/session-guard";
import { DashboardShell } from "@/features/dashboard";

async function hasNextAuthSessionCookie(): Promise<boolean> {
  try {
    const store = await cookies();
    return store
      .getAll()
      .some((c) => c.name.includes("next-auth.session-token") && Boolean(c.value));
  } catch {
    return false;
  }
}

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const auth = await getServerAuthStatus();
  if (!auth.isAuthenticated) {
    if (await hasNextAuthSessionCookie()) {
      redirect("/api/auth/clear-session?callbackUrl=%2Fdashboard");
    }
    redirect("/login?callbackUrl=%2Fdashboard");
  }
  return <DashboardShell>{children}</DashboardShell>;
}
