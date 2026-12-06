"use client";

import React, { useState, useEffect, useId } from "react";
import Image from "next/image";
import { Check, Copy, X } from "lucide-react";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { useEscapeKey } from "@/shared/ui/modal-a11y";

interface TwoFactorModalProps {
  isOpen: boolean;
  onClose: () => void;
  qrCodeDataUrl: string;
  secret: string;
  backupCodes: string[];
  onConfirm: (token: string) => Promise<void>;
}

export function TwoFactorModal({
  isOpen,
  onClose,
  qrCodeDataUrl,
  secret,
  backupCodes,
  onConfirm,
}: TwoFactorModalProps) {
  const { t, locale, direction } = useTranslation();
  const titleId = useId();
  const [token, setToken] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedCodes, setCopiedCodes] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setToken("");
    setError(null);
  }, [isOpen, secret]);

  useEscapeKey(isOpen && !isVerifying, onClose);
  if (!isOpen) return null;

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsVerifying(true);
    setError(null);
    try {
      await onConfirm(token);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t("settings.security2faInvalidCode"));
    } finally {
      setIsVerifying(false);
    }
  };

  const copyBackupCodes = () => {
    navigator.clipboard
      ?.writeText(backupCodes.join("\n"))
      .then(() => {
        setCopiedCodes(true);
        setTimeout(() => setCopiedCodes(false), 2000);
      })
      .catch(() => {});
  };

  return (
    <div
      className={`fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 ${getFontClass(locale)}`}
      dir={direction}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => e.target === e.currentTarget && !isVerifying && onClose()}
    >
      <div className="bg-surface-container rounded-2xl max-w-lg w-full p-6 space-y-5 border border-outline-variant/30 shadow-2xl relative text-start">
        <div className="flex items-center justify-between pb-3 border-b border-outline-variant/20">
          <h3 id={titleId} className="text-base font-bold text-on-surface">
            {t("settings.security2faModalTitle")}
          </h3>
          <button
            type="button"
            onClick={onClose}
            disabled={isVerifying}
            aria-label={t("settings.security2faModalCloseAria")}
            className="p-1 text-on-surface-variant hover:text-on-surface cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && <div className="p-3 rounded-xl bg-error/10 text-error text-xs font-semibold">{error}</div>}

        <div className="flex flex-col sm:flex-row items-center gap-4 bg-surface-container-low p-4 rounded-xl border border-outline-variant/20">
          <Image unoptimized width={128} height={128} src={qrCodeDataUrl} alt="QR Code" className="w-32 h-32 rounded-lg bg-white p-1 shadow" />
          <div className="space-y-1.5 text-xs text-on-surface-variant flex-1 text-start">
            <p className="font-semibold text-on-surface">{t("settings.security2faScanTitle")}</p>
            <p>{t("settings.security2faAppsList")}</p>
            <div className="pt-1">
              <span className="text-[10px] text-on-surface-variant">{t("settings.security2faManualKey")}</span>
              <p className="font-mono text-primary text-xs break-all select-all font-bold" dir="ltr">
                {secret}
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-2 bg-surface-container-lowest p-3 rounded-xl border border-outline-variant/10">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-on-surface">{t("settings.security2faBackupTitle")}</span>
            <button type="button" onClick={copyBackupCodes} className="text-primary hover:underline flex items-center gap-1 text-[11px] cursor-pointer">
              {copiedCodes ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedCodes ? t("common.copied") : t("settings.security2faCopyCodes")}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5 font-mono text-xs text-on-surface-variant" dir="ltr">
            {backupCodes.map((code) => (
              <span key={code} className="bg-surface-container px-2 py-1 rounded text-center">
                {code}
              </span>
            ))}
          </div>
        </div>

        <form onSubmit={handleVerify} className="space-y-3">
          <label htmlFor="twofactor-setup-totp" className="text-xs font-medium text-on-surface-variant">
            {t("settings.security2faEnterTotp")}
          </label>
          <div className="flex gap-2">
            <input
              id="twofactor-setup-totp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={token}
              onChange={(e) => setToken(e.target.value.replace(/\D/g, ""))}
              placeholder="000000"
              className="flex-1 bg-surface-container-high px-4 py-2.5 rounded-xl border border-outline-variant/30 text-center font-mono text-lg font-bold tracking-widest text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/40"
              required
            />
            <button
              type="submit"
              disabled={isVerifying || token.length < 6}
              className="px-6 py-2.5 rounded-xl bg-primary text-on-primary font-bold text-xs shadow-lg hover:opacity-90 disabled:opacity-50 transition"
            >
              {isVerifying ? t("auth.verifying") : t("settings.security2faEnableSubmit")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
