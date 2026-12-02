"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { LogIn, AlertCircle, Mail, Lock, KeyRound, Eye, EyeOff, LogOut } from "lucide-react";
import { loginWithCredentials } from "../services/auth.service";
import { clearAuthCache } from "../hooks/useCurrentUser";
import {
  buildPreservedAuthHref,
  resolvePostAuthDestination,
  translateAuthErrorCode,
} from "../utils/auth-ui.utils";
import { AppButton, AppInput } from "@/shared/ui";
import { GoogleAuthButton, type OAuthStatusItem } from "./GoogleAuthButton";

export function LoginForm({
  initialOAuthStatuses,
}: {
  initialOAuthStatuses?: OAuthStatusItem[];
} = {}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { update: updateSession, status: sessionStatus } = useSession();
  const isVerify2faQuery = searchParams?.get("verify2fa") === "1";
  const queryErrorCode = searchParams?.get("error");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [totpCode, setTotpCode] = useState("");
  const [needsTwoFactor, setNeedsTwoFactor] = useState(isVerify2faQuery);
  const [oauth2faMode, setOauth2faMode] = useState(isVerify2faQuery);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState<string | null>(() => translateAuthErrorCode(queryErrorCode));
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (isVerify2faQuery && sessionStatus !== "unauthenticated") {
      setOauth2faMode(true);
      setNeedsTwoFactor(true);
    } else if (isVerify2faQuery && sessionStatus === "unauthenticated") {
      setOauth2faMode(false);
      setNeedsTwoFactor(false);
    }
  }, [isVerify2faQuery, sessionStatus]);

  useEffect(() => {
    const translated = translateAuthErrorCode(queryErrorCode);
    setError(translated);
  }, [queryErrorCode]);

  const resolvePostLoginDestination = async (): Promise<string> => {
    let verifiedRole: "ADMIN" | "USER" = "USER";
    try {
      const sessRes = await fetch("/api/auth/session", { cache: "no-store" });
      const sessJson = await sessRes.json();
      if (sessJson?.user?.role === "ADMIN") verifiedRole = "ADMIN";
    } catch {
      // Fall back cleanly to default USER navigation if session fetch fails
    }

    const defaultDest = verifiedRole === "ADMIN" ? "/admin" : "/dashboard";
    const candidate = resolvePostAuthDestination(searchParams, defaultDest);
    if (verifiedRole !== "ADMIN" && candidate.startsWith("/admin")) {
      return "/dashboard";
    }
    return candidate;
  };

  const handleCancelOAuth2fa = async () => {
    setIsLoading(true);
    try {
      await fetch("/api/auth/verify-oauth-2fa", { method: "DELETE" }).catch(() => {});
      clearAuthCache();
      await signOut({ callbackUrl: "/login" });
    } catch {
      router.push("/login");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      if (oauth2faMode) {
        const res = await fetch("/api/auth/verify-oauth-2fa", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ totpCode: totpCode.trim() }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          if (res.status === 401) {
            setOauth2faMode(false);
            setNeedsTwoFactor(false);
          }
          setError(data.error || "رمز التحقق الثنائي غير صحيح");
          return;
        }
        await updateSession?.().catch(() => {});
        const destination = await resolvePostLoginDestination();
        router.push(destination);
        router.refresh();
        return;
      }

      const result = await loginWithCredentials(
        email,
        password,
        needsTwoFactor && totpCode.trim() ? totpCode.trim() : undefined,
        rememberMe
      );

      if (result?.error) {
        if (result.error === "2FA_REQUIRED" || result.error.includes("2FA")) {
          setNeedsTwoFactor(true);
          setError("هذا الحساب محمي بالمصادقة الثنائية. أدخل رمز التحقق للمتابعة.");
        } else {
          setError(result.error);
        }
      } else {
        const destination = await resolvePostLoginDestination();
        router.push(destination);
        router.refresh();
      }
    } catch {
      setError("حدث خطأ غير متوقع. يرجى إعادة المحاولة.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md p-8 rounded-3xl bg-surface-container-high/60 border border-white/5 shadow-2xl space-y-6 text-on-surface">
      {/* Tab Switcher */}
      {!oauth2faMode && (
        <div className="p-1 rounded-2xl bg-surface-container-lowest border border-white/5 flex items-center gap-1">
          <Link
            href={buildPreservedAuthHref("/login", searchParams)}
            className="flex-1 py-2 text-center text-xs font-bold rounded-xl bg-primary-container text-on-primary-container shadow-md transition-all"
          >
            تسجيل الدخول
          </Link>
          <Link
            href={buildPreservedAuthHref("/register", searchParams)}
            className="flex-1 py-2 text-center text-xs font-semibold rounded-xl text-on-surface-variant hover:text-on-surface transition-all"
          >
            إنشاء حساب جديد
          </Link>
        </div>
      )}

      <div className="space-y-1">
        <h2 className="text-2xl font-black text-on-surface">
          {oauth2faMode ? "التحقق بخطوتين (2FA)" : "مرحباً بعودتك"}
        </h2>
        <p className="text-xs text-on-surface-variant">
          {oauth2faMode
            ? "أدخل رمز التحقق من تطبيق المصادقة أو رمزاً احتياطياً لإكمال تسجيل الدخول"
            : "أدخل بيانات حسابك للمتابعة إلى لوحة التحكم"}
        </p>
      </div>

      {error && (
        <div
          role="alert"
          aria-live="assertive"
          className="bg-error-container/20 border border-error/30 text-error px-4 py-3 rounded-2xl flex items-center gap-2 text-xs"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form className="space-y-4" onSubmit={handleSubmit}>
        {!oauth2faMode && (
          <>
            <AppInput
              id="login-email"
              label="البريد الإلكتروني"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (needsTwoFactor && !oauth2faMode) {
                  setNeedsTwoFactor(false);
                  setTotpCode("");
                }
              }}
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
                  كلمة المرور
                </label>
                <Link
                  href={buildPreservedAuthHref("/forgot-password", searchParams)}
                  className="text-[11px] text-primary hover:underline cursor-pointer"
                >
                  نسيت كلمة المرور؟
                </Link>
              </div>
              <AppInput
                id="login-password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                dir="ltr"
                startAdornment={<Lock className="w-4 h-4" />}
                endAdornment={
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                    className="p-1 text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                }
              />
            </div>
          </>
        )}

        {needsTwoFactor && (
          <AppInput
            id="login-totp"
            label="رمز التحقق الثنائي (2FA)"
            type="text"
            required
            value={totpCode}
            onChange={(e) => setTotpCode(e.target.value)}
            placeholder="000000 أو XXXX-XXXX"
            dir="ltr"
            autoComplete="one-time-code"
            startAdornment={<KeyRound className="w-4 h-4" />}
          />
        )}

        {!oauth2faMode && (
          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="remember"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="w-4 h-4 rounded bg-surface-container border-white/10 text-primary focus:ring-primary/20 accent-primary"
            />
            <label htmlFor="remember" className="text-xs text-on-surface-variant cursor-pointer">
              تذكر بيانات الدخول على هذا الجهاز
            </label>
          </div>
        )}

        <AppButton
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          isLoading={isLoading}
          rightIcon={<LogIn className="w-4 h-4" />}
        >
          {isLoading ? "جاري التحقق..." : oauth2faMode ? "تأكيد الرمز والمتابعة" : "تسجيل الدخول"}
        </AppButton>

        {oauth2faMode && (
          <AppButton
            type="button"
            variant="ghost"
            size="md"
            fullWidth
            disabled={isLoading}
            onClick={handleCancelOAuth2fa}
            rightIcon={<LogOut className="w-4 h-4" />}
          >
            إلغاء وتسجيل الخروج
          </AppButton>
        )}
      </form>

      {!oauth2faMode && (
        <GoogleAuthButton
          label="أو المتابعة السريعة عبر"
          mode="login"
          callbackUrl={resolvePostAuthDestination(searchParams, "/dashboard")}
          initialStatuses={initialOAuthStatuses}
        />
      )}
    </div>
  );
}
