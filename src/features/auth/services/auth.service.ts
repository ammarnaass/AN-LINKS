import { signIn } from "next-auth/react";
import { RegistrationInput } from "../types/auth.types";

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
  try {
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(formData),
    });

    const data = await res.json();
    if (!res.ok) {
      return { ok: false, errors: data.errors || ["فشل إنشاء الحساب"] };
    }

    return {
      ok: true,
      user: data.user,
      requiresEmailVerification: Boolean(data.requiresEmailVerification),
      verificationEmailSent: Boolean(data.verificationEmailSent),
    };
  } catch {
    return { ok: false, errors: ["حدث خطأ في الاتصال، يرجى المحاولة مرة أخرى"] };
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

