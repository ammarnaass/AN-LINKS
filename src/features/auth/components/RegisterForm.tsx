"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Sparkles, AlertCircle, User, Mail, Lock, AtSign, Eye, EyeOff, CheckCircle2, Loader2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { validateRegistrationInput, validateUsernameFormat } from "../validators/auth.validator";
import { registerAccount, loginWithCredentials } from "../services/auth.service";
import { buildPreservedAuthHref, readDecodedCookie, resolvePostAuthDestination } from "../utils/auth-ui.utils";
import { useUsernameAvailability } from "../hooks/useUsernameAvailability";
import { AppButton, AppInput } from "@/shared/ui";
import { GoogleAuthButton, type OAuthStatusItem } from "./GoogleAuthButton";

export function RegisterForm({
  initialOAuthStatuses,
}: {
  initialOAuthStatuses?: OAuthStatusItem[];
} = {}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t, direction, locale } = useTranslation();
  const initialUsername = searchParams?.get("username") || "";

  const [formData, setFormData] = useState({
    displayName: "",
    username: initialUsername,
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
    ? usernameError ||
      (usernameAvailability.status === "taken" ? t("auth.usernameTaken") : undefined)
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
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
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
      const refFromQuery = searchParams?.get("ref")?.trim();
      const refFromCookie = readDecodedCookie("anlinks_ref");
      const referralCode = refFromQuery || refFromCookie || undefined;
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
    <div
      dir={direction}
      className="w-full max-w-md p-8 rounded-3xl bg-surface-container-high/60 border border-outline-variant/25 shadow-2xl space-y-6 text-on-surface"
    >
      {/* Tab Switcher */}
      <div className="p-1 rounded-2xl bg-surface-container-lowest border border-outline-variant/25 flex items-center gap-1">
        <Link
          href={buildPreservedAuthHref("/login", searchParams)}
          className="flex-1 py-2 text-center text-xs font-semibold rounded-xl text-on-surface-variant hover:text-on-surface transition-all"
        >
          {t("auth.login")}
        </Link>
        <Link
          href={buildPreservedAuthHref("/register", searchParams)}
          className="flex-1 py-2 text-center text-xs font-bold rounded-xl bg-primary-container text-on-primary-container shadow-md transition-all"
        >
          {t("auth.register")}
        </Link>
      </div>

      <div className="space-y-1">
        <h2 className="text-2xl font-black text-on-surface">{t("auth.registerTitle")}</h2>
        <p className="text-xs text-on-surface-variant">{t("auth.registerSubtitle")}</p>
      </div>

      {errors.length > 0 && (
        <div
          role="alert"
          aria-live="assertive"
          className="bg-error-container/20 border border-error/30 text-error p-3.5 rounded-2xl space-y-1 text-xs"
        >
          {errors.map((err, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{err}</span>
            </div>
          ))}
        </div>
      )}

      <form className="space-y-4" onSubmit={handleSubmit}>
        <AppInput
          id="register-display-name"
          label={t("auth.displayNameLabel")}
          type="text"
          name="displayName"
          required
          autoComplete="name"
          value={formData.displayName}
          onChange={handleChange}
          placeholder={t("auth.displayNamePlaceholder")}
          startAdornment={<User className="w-4 h-4" />}
        />

        <AppInput
          id="register-username"
          label={t("auth.usernameSlugLabel")}
          type="text"
          name="username"
          required
          autoComplete="username"
          value={formData.username}
          onChange={handleChange}
          dir="ltr"
          placeholder="sara"
          error={resolvedUsernameError}
          helperText={usernameHelperText}
          startAdornment={<AtSign className="w-4 h-4" />}
          endAdornment={
            usernameAvailability.status === "checking" ? (
              <Loader2 className="w-4 h-4 animate-spin text-on-surface-variant" />
            ) : usernameAvailability.status === "available" ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            ) : undefined
          }
        />

        <AppInput
          id="register-email"
          label={t("auth.email")}
          type="email"
          name="email"
          required
          autoComplete="email"
          value={formData.email}
          onChange={handleChange}
          dir="ltr"
          placeholder="sara@example.com"
          startAdornment={<Mail className="w-4 h-4" />}
        />

        <AppInput
          id="register-password"
          label={t("auth.password")}
          type={showPassword ? "text" : "password"}
          name="password"
          required
          autoComplete="new-password"
          value={formData.password}
          onChange={handleChange}
          dir="ltr"
          placeholder={t("auth.passwordMinPlaceholder")}
          startAdornment={<Lock className="w-4 h-4" />}
          endAdornment={
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? t("auth.hidePassword") : t("auth.showPassword")}
              className="p-1 text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          }
        />

        <AppButton
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          isLoading={isLoading}
          disabled={isLoading || !!usernameError || usernameAvailability.status === "taken"}
          rightIcon={<Sparkles className="w-4 h-4" />}
          className="mt-2"
        >
          {isLoading ? t("auth.creatingAccount") : t("auth.createFreeAccount")}
        </AppButton>
      </form>

      <GoogleAuthButton
        mode="register"
        callbackUrl={resolvePostAuthDestination(searchParams, "/dashboard")}
        initialStatuses={initialOAuthStatuses}
      />
    </div>
  );
}
