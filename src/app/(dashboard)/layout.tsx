import React from "react";
import { redirect } from "next/navigation";
import { getServerAuthStatus } from "@/features/auth/server/session-guard";
import { DashboardShell } from "@/features/dashboard";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const auth = await getServerAuthStatus();
  if (!auth.isAuthenticated) {
    redirect("/login?callbackUrl=%2Fdashboard");
  }
  return <DashboardShell>{children}</DashboardShell>;
}
