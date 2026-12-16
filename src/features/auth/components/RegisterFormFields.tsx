"use client";

import React from "react";
import { Sparkles, User, Mail, Lock, AtSign, Eye, EyeOff, CheckCircle2, Loader2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { AppButton, AppInput } from "@/shared/ui";
import type { UsernameAvailabilityStatus } from "../hooks/useUsernameAvailability";

interface RegisterFormFieldsProps {
  formData: { displayName: string; username: string; email: string; password: string };
  showPassword: boolean;
  onTogglePassword: () => void;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSubmit: (e: React.FormEvent) => void;
  resolvedUsernameError: string | undefined;
  usernameHelperText: string | undefined;
  usernameStatus: UsernameAvailabilityStatus;
  isLoading: boolean;
  hasUsernameFormatError: boolean;
}

/** Input fields and submit button for creator registration. */
export function RegisterFormFields({
  formData,
  showPassword,
  onTogglePassword,
  onChange,
  onSubmit,
  resolvedUsernameError,
  usernameHelperText,
  usernameStatus,
  isLoading,
  hasUsernameFormatError,
}: RegisterFormFieldsProps) {
  const { t } = useTranslation();

  return (
    <form className="space-y-4" onSubmit={onSubmit}>
      <AppInput
        id="register-display-name"
        label={t("auth.displayNameLabel")}
        type="text"
        name="displayName"
        required
        autoComplete="name"
        value={formData.displayName}
        onChange={onChange}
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
        onChange={onChange}
        dir="ltr"
        placeholder="username"
        error={resolvedUsernameError}
        helperText={usernameHelperText}
        startAdornment={<AtSign className="w-4 h-4" />}
        endAdornment={
          usernameStatus === "checking" ? (
            <Loader2 className="w-4 h-4 animate-spin text-on-surface-variant" />
          ) : usernameStatus === "available" ? (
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
        onChange={onChange}
        dir="ltr"
        placeholder="name@domain.com"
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
        onChange={onChange}
        dir="ltr"
        placeholder={t("auth.passwordMinPlaceholder")}
        startAdornment={<Lock className="w-4 h-4" />}
        endAdornment={
          <button
            type="button"
            onClick={onTogglePassword}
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
        disabled={isLoading || hasUsernameFormatError || usernameStatus === "taken"}
        rightIcon={<Sparkles className="w-4 h-4" />}
        className="mt-2"
      >
        {isLoading ? t("auth.creatingAccount") : t("auth.createFreeAccount")}
      </AppButton>
    </form>
  );
}
