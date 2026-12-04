"use client";

import React from "react";
import Link from "next/link";
import { Mail, Lock, Eye, EyeOff } from "lucide-react";
import { AppInput } from "@/shared/ui";
import { useTranslation } from "@/shared/i18n";

interface LoginCredentialsFieldsProps {
  email: string;
  onEmailChange: (value: string) => void;
  password: string;
  onPasswordChange: (value: string) => void;
  showPassword: boolean;
  onToggleShowPassword: () => void;
  rememberMe: boolean;
  onRememberMeChange: (checked: boolean) => void;
  forgotPasswordHref: string;
}

export function LoginCredentialsFields({
  email,
  onEmailChange,
  password,
  onPasswordChange,
  showPassword,
  onToggleShowPassword,
  rememberMe,
  onRememberMeChange,
  forgotPasswordHref,
}: LoginCredentialsFieldsProps) {
  const { t } = useTranslation();

  return (
    <>
      <AppInput
        id="login-email"
        label={t("auth.email")}
        type="email"
        required
        autoComplete="email"
        value={email}
        onChange={(e) => onEmailChange(e.target.value)}
        placeholder="sara@example.com"
        dir="ltr"
        startAdornment={<Mail className="w-4 h-4" />}
      />

      <div className="space-y-1">
        <div className="flex items-center justify-between px-0.5">
          <label
            htmlFor="login-password"
            className="text-xs font-semibold text-on-surface-variant"
          >
            {t("auth.password")}
          </label>
          <Link
            href={forgotPasswordHref}
            className="text-[11px] text-primary hover:underline cursor-pointer"
          >
            {t("auth.forgotPassword")}
          </Link>
        </div>
        <AppInput
          id="login-password"
          type={showPassword ? "text" : "password"}
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => onPasswordChange(e.target.value)}
          placeholder="••••••••"
          dir="ltr"
          startAdornment={<Lock className="w-4 h-4" />}
          endAdornment={
            <button
              type="button"
              onClick={onToggleShowPassword}
              aria-label={showPassword ? t("auth.hidePassword") : t("auth.showPassword")}
              className="p-1 text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          }
        />
      </div>

      <div className="flex items-center gap-2 pt-1">
        <input
          type="checkbox"
          id="remember"
          checked={rememberMe}
          onChange={(e) => onRememberMeChange(e.target.checked)}
          className="w-4 h-4 rounded bg-surface-container border-white/10 text-primary focus:ring-primary/20 accent-primary"
        />
        <label htmlFor="remember" className="text-xs text-on-surface-variant cursor-pointer">
          {t("auth.rememberMeLabel")}
        </label>
      </div>
    </>
  );
}
