import { signIn } from "next-auth/react";
import { RegistrationInput } from "../types/auth.types";
import { resolveLocaleArg } from "@/shared/i18n/utils/api-messages";
import { getClientFallbackCopy } from "@/shared/i18n/utils/settings-validation-i18n";

export interface RegisterResponse {
  ok: boolean;
  errors?: string[];
  requiresEmailVerification?: boolean;
  verificationEmailSent?: boolean;
  user?: {
    id: string;
    username: string;
    email: string;
  };
}

export async function registerAccount(formData: RegistrationInput): Promise<RegisterResponse> {
  const copy = getClientFallbackCopy(resolveLocaleArg());
  try {
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(formData),
    });

    const data = await res.json();
    if (!res.ok) {
      return { ok: false, errors: data.errors || [copy.registerFailed] };
    }

    return {
      ok: true,
      user: data.user,
      requiresEmailVerification: Boolean(data.requiresEmailVerification),
      verificationEmailSent: Boolean(data.verificationEmailSent),
    };
  } catch {
    return { ok: false, errors: [copy.networkRetry] };
  }
}

export async function loginWithCredentials(
  email: string,
  password: string,
  totpCode?: string,
  rememberMe = true
) {
  return signIn("credentials", {
    redirect: false,
    email,
    password,
    rememberMe: rememberMe ? "true" : "false",
    ...(totpCode ? { totpCode } : {}),
  });
}

