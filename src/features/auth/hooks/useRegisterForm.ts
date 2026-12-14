"use client";

import type React from "react";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslation } from "@/shared/i18n";
import { validateRegistrationInput, validateUsernameFormat } from "../validators/auth.validator";
import { loginWithCredentials, registerAccount } from "../services/auth-credentials.client";
import { readDecodedCookie, resolvePostAuthDestination } from "../utils/auth-ui.utils";
import { useUsernameAvailability } from "./useUsernameAvailability";

/** Manages registration form state, username availability, and account creation + auto-login. */
export function useRegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t, locale } = useTranslation();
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

  return {
    searchParams,
    formData,
    showPassword,
    togglePassword: () => setShowPassword((prev) => !prev),
    errors,
    isLoading,
    usernameError,
    usernameStatus: usernameAvailability.status,
    resolvedUsernameError,
    usernameHelperText,
    handleChange,
    handleSubmit,
  };
}
