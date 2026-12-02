import React, { Suspense } from "react";
import { RegisterForm } from "@/features/auth";
import { getPublicOAuthStatuses } from "@/features/admin/services/oauth-settings.service";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const initialOAuthStatuses = await getPublicOAuthStatuses().catch(() => undefined);

  return (
    <Suspense
      fallback={
        <div className="w-full max-w-md h-[540px] p-8 rounded-3xl bg-surface-container-high/60 border border-white/5 animate-pulse" />
      }
    >
      <RegisterForm initialOAuthStatuses={initialOAuthStatuses} />
    </Suspense>
  );
}
