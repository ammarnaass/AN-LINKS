"use client";

import React, { useState } from "react";
import { Check, QrCode, Share2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { shareBioProfile } from "../../utils/share-bio.utils";

export interface ProfileActionBarProps {
  username?: string;
  displayName?: string;
  showQr?: boolean;
  onOpenQr?: () => void;
  onOpenShare?: () => void;
}

export function ProfileActionBar({
  username,
  displayName,
  showQr = true,
  onOpenQr,
  onOpenShare,
}: ProfileActionBarProps) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    if (onOpenShare) {
      onOpenShare();
      return;
    }
    const shareUrl =
      typeof window !== "undefined"
        ? username
          ? `${window.location.origin}/${username}`
          : window.location.href
        : username
          ? `/${username}`
          : "/";
    const outcome = await shareBioProfile({
      url: shareUrl,
      title: displayName || username || t("common.brand"),
    });
    if (outcome === "copied") {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } else if (outcome === "fallback") {
      onOpenQr?.();
    }
  };

  return (
    <div className="w-full flex items-center justify-between mb-6 px-1">
      {showQr ? (
        <button
          type="button"
          onClick={onOpenQr}
          className="w-9 h-9 rounded-full bg-surface-container-high/80 text-on-surface flex items-center justify-center hover:bg-surface-bright hover:text-primary transition-all shadow-sm active:scale-95 group cursor-pointer"
          title={t("bio.showQr")}
          aria-label={t("bio.showQr")}
        >
          <QrCode className="w-4 h-4 group-hover:rotate-6 transition-transform" />
        </button>
      ) : (
        <span className="w-9" />
      )}

      <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container-high/90 border border-outline-variant/25 shadow-xs">
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-primary" />
        </span>
        <span className="text-[11px] font-semibold text-primary tracking-wide">
          {t("bio.availableForCollab")}
        </span>
      </div>

      <button
        type="button"
        onClick={handleShare}
        className="w-9 h-9 rounded-full bg-surface-container-high/80 text-on-surface flex items-center justify-center hover:bg-surface-bright hover:text-primary transition-all shadow-sm active:scale-95 group cursor-pointer"
        title={copied ? t("bio.shareCopied") : t("bio.sharePage")}
        aria-label={copied ? t("bio.shareCopied") : t("bio.sharePage")}
      >
        {copied ? (
          <Check className="w-4 h-4 text-emerald-400" />
        ) : (
          <Share2 className="w-4 h-4 group-hover:-translate-y-0.5 transition-transform" />
        )}
      </button>
    </div>
  );
}
