"use client";

import React, { useState } from "react";
import { useSearchParams } from "next/navigation";
import { MailCheck, X, Loader2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { useCurrentUser } from "@/features/auth";

export function EmailVerificationBanner() {
  const searchParams = useSearchParams();
  const { user, isAuthenticated } = useCurrentUser();
  const { t } = useTranslation();

  const [dismissed, setDismissed] = useState(false);
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const hasVerifyNotice = searchParams?.get("verifyNotice") === "1";
  const isExplicitlyUnverified = isAuthenticated && user?.emailVerified === null;
  const shouldShow = !dismissed && ((hasVerifyNotice && !user?.emailVerified) || isExplicitlyUnverified);

  if (!shouldShow) return null;

  const handleResend = async () => {
    if (sending) return;
    setSending(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: user?.email || undefined }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        setFeedback({ type: "success", text: t("dashboard.verificationResentSuccess") });
      } else {
        setFeedback({ type: "error", text: data?.error || t("dashboard.verificationResentError") });
      }
    } catch {
      setFeedback({ type: "error", text: t("dashboard.verificationResentError") });
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      role="status"
      className="mb-4 p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-wrap items-center justify-between gap-3 text-xs text-start"
    >
      <div className="space-y-1 min-w-0 flex-1">
        <div className="flex items-center gap-2.5">
          <MailCheck className="w-4 h-4 text-amber-400 shrink-0" />
          <div className="min-w-0">
            <span className="font-bold text-on-surface me-1.5">
              {t("dashboard.verifyEmailNoticeTitle")}:
            </span>
            <span className="text-on-surface-variant">{t("dashboard.verifyEmailNoticeBody")}</span>
          </div>
        </div>
        {feedback && (
          <p
            className={`text-[11px] font-semibold ${
              feedback.type === "success" ? "text-emerald-400" : "text-error"
            }`}
          >
            {feedback.text}
          </p>
        )}
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          disabled={sending}
          onClick={() => void handleResend()}
          className="px-3.5 py-1.5 rounded-xl bg-amber-500 text-slate-950 font-bold hover:opacity-90 disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
        >
          {sending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          <span>{sending ? t("dashboard.resendingVerification") : t("dashboard.resendVerificationBtn")}</span>
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="p-1 text-on-surface-variant hover:text-on-surface cursor-pointer"
          aria-label={t("common.close")}
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
