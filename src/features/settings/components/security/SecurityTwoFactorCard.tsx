"use client";

import React, { useState } from "react";
import { Lock } from "lucide-react";
import { useTranslation } from "@/shared/i18n";

interface SecurityTwoFactorCardProps {
  isEnabled: boolean;
  hasPassword?: boolean;
  isLoading: boolean;
  isStartingSetup?: boolean;
  feedback?: { type: "success" | "error"; text: string } | null;
  onStartSetup: () => void;
  onDisable: (password: string) => Promise<void>;
}

export function SecurityTwoFactorCard({
  isEnabled,
  hasPassword = true,
  isLoading,
  isStartingSetup = false,
  feedback = null,
  onStartSetup,
  onDisable,
}: SecurityTwoFactorCardProps) {
  const { t } = useTranslation();
  const [showDisablePrompt, setShowDisablePrompt] = useState(false);
  const [password, setPassword] = useState("");
  const [isDisabling, setIsDisabling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDisableSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsDisabling(true);
    setError(null);
    try {
      await onDisable(password);
      setShowDisablePrompt(false);
      setPassword("");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t("settings.security2faDisableErr"));
    } finally {
      setIsDisabling(false);
    }
  };

  return (
    <div className="bg-surface-container-low rounded-2xl p-6 lg:p-8 space-y-4 shadow-xl border border-outline-variant/30 flex flex-col justify-between">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary-container/20 text-primary flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-on-surface text-base">{t("settings.security2faTitle")}</h3>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  isEnabled ? "bg-primary/20 text-primary" : "bg-surface-container-high text-on-surface-variant"
                }`}
              >
                {isLoading
                  ? t("settings.security2faChecking")
                  : isEnabled
                    ? t("settings.security2faEnabled")
                    : t("settings.security2faDisabled")}
              </span>
            </div>
          </div>
        </div>

        <p className="text-xs text-on-surface-variant leading-relaxed">
          {t("settings.security2faDesc")}
        </p>

        {feedback && (
          <div
            className={`p-2.5 rounded-xl text-xs font-semibold ${
              feedback.type === "success"
                ? "bg-primary/10 text-primary border border-primary/20"
                : "bg-error/10 text-error border border-error/20"
            }`}
          >
            {feedback.text}
          </div>
        )}

        {error && <p className="text-xs text-error">{error}</p>}

        {showDisablePrompt && (
          <form onSubmit={handleDisableSubmit} className="space-y-2 pt-2">
            <input
              type={hasPassword ? "password" : "text"}
              placeholder={
                hasPassword
                  ? t("settings.security2faDisablePassPlaceholder")
                  : t("settings.security2faDisableCodePlaceholder")
              }
              dir={hasPassword ? undefined : "ltr"}
              autoComplete={hasPassword ? "current-password" : "one-time-code"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-surface-container px-3 py-2 rounded-xl text-xs border border-outline-variant/30 text-on-surface"
              required
            />
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={isDisabling}
                className="px-3 py-1.5 rounded-lg bg-error text-on-error text-xs font-bold"
              >
                {isDisabling ? t("settings.security2faDisabling") : t("settings.security2faConfirmDisable")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDisablePrompt(false);
                  setPassword("");
                  setError(null);
                }}
                className="px-3 py-1.5 rounded-lg bg-surface-container text-xs text-on-surface"
              >
                {t("common.cancel")}
              </button>
            </div>
          </form>
        )}
      </div>

      {!showDisablePrompt && (
        <div className="pt-2">
          {isEnabled ? (
            <button
              type="button"
              onClick={() => setShowDisablePrompt(true)}
              className="px-4 py-2 rounded-xl bg-surface-container-high text-error text-xs font-semibold hover:bg-error/10 transition"
            >
              {t("settings.security2faDisableBtn")}
            </button>
          ) : (
            <button
              type="button"
              onClick={onStartSetup}
              disabled={isLoading || isStartingSetup}
              className="px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold shadow hover:opacity-90 transition disabled:opacity-50"
            >
              {isStartingSetup ? t("settings.security2faPreparing") : t("settings.security2faEnableNow")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
