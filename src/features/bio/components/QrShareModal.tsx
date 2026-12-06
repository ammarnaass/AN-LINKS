"use client";

import React, { useState, useEffect } from "react";
import QRCode from "qrcode";
import { X, Check, Copy, Share2 } from "lucide-react";
import { TwitterXIcon, WhatsappIcon, TelegramIcon } from "@/shared/ui";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { useEscapeKey } from "../utils/modal-a11y";

interface QrShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  username: string;
  displayName: string;
}

export function QrShareModal({
  isOpen,
  onClose,
  username,
  displayName,
}: QrShareModalProps) {
  const { locale, direction, t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");

  useEscapeKey(isOpen, onClose);

  const pageUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/${username}`
      : `/${username}`;

  useEffect(() => {
    if (!isOpen || !username) return;
    let active = true;
    const fullUrl =
      typeof window !== "undefined" ? `${window.location.origin}/${username}` : `/${username}`;
    QRCode.toDataURL(fullUrl, { width: 240, margin: 1 })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isOpen, username]);

  if (!isOpen) return null;

  const handleCopy = () => {
    navigator.clipboard
      ?.writeText?.(pageUrl)
      ?.then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => {});
  };

  const shareText = encodeURIComponent(t("bio.qrShareText", { name: displayName, url: pageUrl }));

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fade-in ${getFontClass(locale)}`}
      dir={direction}
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="qr-share-modal-title"
        className="relative w-full max-w-sm bg-surface-container-high border border-outline-variant/40 rounded-2xl shadow-2xl p-6 text-on-surface z-10 space-y-6"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary/20 text-primary flex items-center justify-center">
              <Share2 className="w-4 h-4" />
            </div>
            <h2 id="qr-share-modal-title" className="text-base font-bold text-on-surface">
              {t("bio.qrTitle")}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-on-surface transition"
            aria-label={t("common.close")}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col items-center justify-center p-5 bg-white rounded-xl shadow-inner mx-auto max-w-[220px]">
          {qrDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={qrDataUrl}
              alt={t("bio.qrAlt", { username })}
              className="w-40 h-40 object-contain"
            />
          ) : (
            <div className="w-40 h-40 rounded-lg bg-gray-100 animate-pulse" />
          )}
          <span className="text-[11px] font-mono font-semibold text-gray-500 mt-2 dir-ltr" dir="ltr">
            @{username}
          </span>
        </div>

        <div className="flex items-center gap-2 p-1.5 bg-surface-container-lowest rounded-xl border border-outline-variant/30">
          <input
            type="text"
            readOnly
            value={pageUrl}
            aria-label={t("bio.sharePage")}
            className="flex-1 bg-transparent px-3 text-xs font-mono text-on-surface-variant focus:outline-none truncate dir-ltr text-start"
            dir="ltr"
          />
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-on-primary font-bold text-xs shadow-sm hover:bg-primary-container transition active:scale-95 shrink-0"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>{t("common.copied")}</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>{t("common.copy")}</span>
              </>
            )}
          </button>
        </div>

        <div className="space-y-2">
          <span className="text-xs text-on-surface-variant font-medium block text-start">
            {t("bio.qrQuickShare")}
          </span>
          <div className="grid grid-cols-3 gap-2">
            <a
              href={`https://wa.me/?text=${shareText}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 p-2 rounded-xl bg-surface-container hover:bg-surface-bright text-xs font-medium text-emerald-400 transition"
            >
              <WhatsappIcon className="w-4 h-4" />
              <span>{t("bio.qrWhatsapp")}</span>
            </a>
            <a
              href={`https://twitter.com/intent/tweet?text=${shareText}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 p-2 rounded-xl bg-surface-container hover:bg-surface-bright text-xs font-medium text-on-surface transition"
            >
              <TwitterXIcon className="w-3.5 h-3.5" />
              <span>{t("bio.qrX")}</span>
            </a>
            <a
              href={`https://t.me/share/url?url=${encodeURIComponent(pageUrl)}&text=${encodeURIComponent(displayName)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 p-2 rounded-xl bg-surface-container hover:bg-surface-bright text-xs font-medium text-sky-400 transition"
            >
              <TelegramIcon className="w-4 h-4" />
              <span>{t("bio.qrTelegram")}</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
