"use client";

import React, { useState } from "react";
import { Lock, ShieldAlert, X, Loader2, ArrowLeft } from "lucide-react";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { useEscapeKey } from "../utils/modal-a11y";

interface LinkGateModalProps {
  isOpen: boolean;
  onClose: () => void;
  linkId: string;
  linkTitle: string;
  hasPin: boolean;
  isSensitive: boolean;
}

/**
 * Interactive visitor gate modal handling PIN-protected links and +18 sensitive content warnings.
 */
export function LinkGateModal({
  isOpen,
  onClose,
  linkId,
  linkTitle,
  hasPin,
  isSensitive,
}: LinkGateModalProps) {
  const { locale, direction, t } = useTranslation();
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  useEscapeKey(isOpen, onClose);

  if (!isOpen) return null;

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!hasPin) {
      window.open(`/go/${linkId}`, "_blank", "noopener,noreferrer");
      onClose();
      return;
    }

    if (!pin.trim()) {
      setError(t("bio.gatePinRequired"));
      return;
    }

    try {
      setIsVerifying(true);
      const res = await fetch("/api/bio/verify-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ linkId, pin }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || t("bio.gatePinInvalid"));
        return;
      }
      window.open(data.redirectUrl, "_blank", "noopener,noreferrer");
      setPin("");
      onClose();
    } catch {
      setError(t("bio.gatePinError"));
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn ${getFontClass(locale)}`}
      dir={direction}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="link-gate-modal-title"
        className="w-full max-w-sm rounded-3xl bg-surface-container-high border border-outline-variant/30 p-6 shadow-2xl space-y-5 text-start"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${hasPin ? "bg-primary/15 text-primary" : "bg-amber-500/15 text-amber-600 dark:text-amber-400"}`}>
              {hasPin ? <Lock className="w-5 h-5" /> : <ShieldAlert className="w-5 h-5" />}
            </div>
            <div>
              <h3 id="link-gate-modal-title" className="text-sm font-bold text-on-surface">
                {hasPin ? t("bio.gatePinTitle") : t("bio.gateSensitiveTitle")}
              </h3>
              <p className="text-[11px] text-on-surface-variant truncate max-w-[200px]">{linkTitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close")}
            className="p-1.5 rounded-xl text-outline hover:text-on-surface hover:bg-surface-container-highest/50 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleConfirm} className="space-y-4">
          {isSensitive && (
            <p className="text-xs text-amber-800 dark:text-amber-300/90 bg-amber-500/10 border border-amber-500/20 rounded-2xl p-3 leading-relaxed">
              {t("bio.gateSensitiveNotice")}
            </p>
          )}

          {hasPin && (
            <div className="space-y-1.5">
              <label htmlFor="link-gate-pin-input" className="text-xs font-semibold text-on-surface">{t("bio.gatePinLabel")}</label>
              <input
                id="link-gate-pin-input"
                type="password"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="••••"
                dir="ltr"
                autoFocus
                className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-lowest border border-outline-variant/35 text-center font-mono text-sm text-on-surface focus:outline-none focus:border-primary"
              />
            </div>
          )}

          {error && <p className="text-xs text-error font-medium">{error}</p>}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-on-surface-variant hover:bg-surface-container-highest/50 transition"
            >
              {t("common.cancel")}
            </button>
            <button
              type="submit"
              disabled={isVerifying}
              className="px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold flex items-center gap-1.5 hover:brightness-110 transition disabled:opacity-60"
            >
              {isVerifying ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ArrowLeft className="w-3.5 h-3.5 ltr:rotate-180" />
              )}
              <span>{hasPin ? t("bio.gateSubmitPin") : t("bio.gateSubmitSensitive")}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
