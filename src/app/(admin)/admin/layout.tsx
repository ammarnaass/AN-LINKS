import React from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getServerAuthStatus } from "@/features/auth/server/session-guard";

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

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const auth = await getServerAuthStatus();
  if (!auth.isAuthenticated || !auth.user) {
    if (await hasNextAuthSessionCookie()) {
      redirect("/api/auth/clear-session?callbackUrl=%2Fadmin");
    }
    redirect("/login?callbackUrl=%2Fadmin");
  }
  if (!auth.isAdmin) {
    redirect("/dashboard");
  }
  return <>{children}</>;
}
