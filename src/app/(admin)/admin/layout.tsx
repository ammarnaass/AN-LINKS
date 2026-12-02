import React from "react";
import { redirect } from "next/navigation";
import { getServerAuthStatus } from "@/features/auth/server/session-guard";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const auth = await getServerAuthStatus();
  if (!auth.isAuthenticated || !auth.user) {
    redirect("/login?callbackUrl=%2Fadmin");
  }
  if (!auth.isAdmin) {
    redirect("/dashboard");
  }
  return <>{children}</>;
}
