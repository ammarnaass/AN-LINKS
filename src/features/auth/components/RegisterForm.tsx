"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { validateRegistrationInput, validateUsernameFormat } from "../validators/auth.validator";
import { registerAccount, loginWithCredentials } from "../services/auth.service";
import { buildPreservedAuthHref, readDecodedCookie, resolvePostAuthDestination } from "../utils/auth-ui.utils";
import { useUsernameAvailability } from "../hooks/useUsernameAvailability";
import { GoogleAuthButton, type OAuthStatusItem } from "./GoogleAuthButton";
import { RegisterFormFields } from "./RegisterFormFields";

export function RegisterForm({ initialOAuthStatuses }: { initialOAuthStatuses?: OAuthStatusItem[] } = {}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t, direction, locale } = useTranslation();
  const [formData, setFormData] = useState({
    displayName: "",
    username: searchParams?.get("username") || "",
    email: "",
    password: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const qUsername = searchParams?.get("username");
    if (qUsername) {
      setFormData((prev) => (prev.username ? prev : { ...prev, username: qUsername }));
    }
  }, [searchParams]);

  const usernameError = validateUsernameFormat(formData.username, { locale });
  const usernameAvailability = useUsernameAvailability(formData.username, usernameError);
  const resolvedUsernameError = formData.username
    ? usernameError || (usernameAvailability.status === "taken" ? t("auth.usernameTaken") : undefined)
    : undefined;
  const usernameHelperText =
    formData.username && !resolvedUsernameError
      ? usernameAvailability.status === "checking"
        ? t("auth.usernameChecking")
        : usernameAvailability.status === "available"
          ? t("auth.usernameAvailable", { username: formData.username })
          : t("auth.usernameHelper", { username: formData.username })
      : undefined;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors([]);

    const validation = validateRegistrationInput(formData, locale);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setIsLoading(true);
    try {
      const referralCode = searchParams?.get("ref")?.trim() || readDecodedCookie("anlinks_ref") || undefined;
      const regRes = await registerAccount({ ...formData, referralCode });
      if (!regRes.ok) {
        setErrors(regRes.errors || [t("auth.registerFailed")]);
        return;
      }
      const loginRes = await loginWithCredentials(formData.email, formData.password);
      if (loginRes?.error) {
        setErrors([t("auth.registerAutoLoginFailed")]);
        return;
      }
      const candidate = resolvePostAuthDestination(searchParams, "/dashboard");
      const baseDestination = candidate.startsWith("/admin") ? "/dashboard" : candidate;
      const destination = regRes.requiresEmailVerification
        ? `${baseDestination}${baseDestination.includes("?") ? "&" : "?"}verifyNotice=1`
        : baseDestination;
      router.push(destination);
      router.refresh();
    } catch {
      setErrors([t("auth.registerUnexpectedError")]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div dir={direction} className="w-full max-w-md p-8 rounded-3xl bg-surface-container-high/60 border border-outline-variant/25 shadow-2xl space-y-6 text-on-surface">
      <div className="p-1 rounded-2xl bg-surface-container-lowest border border-outline-variant/25 flex items-center gap-1">
        <Link href={buildPreservedAuthHref("/login", searchParams)} className="flex-1 py-2 text-center text-xs font-semibold rounded-xl text-on-surface-variant hover:text-on-surface transition-all">
          {t("auth.login")}
        </Link>
        <Link href={buildPreservedAuthHref("/register", searchParams)} className="flex-1 py-2 text-center text-xs font-bold rounded-xl bg-primary-container text-on-primary-container shadow-md transition-all">
          {t("auth.register")}
        </Link>
      </div>

      <div className="space-y-1">
        <h2 className="text-2xl font-black text-on-surface">{t("auth.registerTitle")}</h2>
        <p className="text-xs text-on-surface-variant">{t("auth.registerSubtitle")}</p>
      </div>

      {errors.length > 0 && (
        <div role="alert" aria-live="assertive" className="bg-error-container/20 border border-error/30 text-error p-3.5 rounded-2xl space-y-1 text-xs">
          {errors.map((err, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{err}</span>
            </div>
          ))}
        </div>
      )}

      <RegisterFormFields
        formData={formData}
        showPassword={showPassword}
        onTogglePassword={() => setShowPassword((prev) => !prev)}
        onChange={handleChange}
        onSubmit={handleSubmit}
        resolvedUsernameError={resolvedUsernameError}
        usernameHelperText={usernameHelperText}
        usernameStatus={usernameAvailability.status}
        isLoading={isLoading}
        hasUsernameFormatError={Boolean(usernameError)}
      />

      <GoogleAuthButton
        mode="register"
        callbackUrl={resolvePostAuthDestination(searchParams, "/dashboard")}
        initialStatuses={initialOAuthStatuses}
      />
    </div>
  );
}
