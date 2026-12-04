"use client";

import React, { useState } from "react";
import { Check, QrCode, Share2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";

export interface ShareNavigatorLike {
  share?: (data: { title?: string; url?: string }) => Promise<void>;
  clipboard?: { writeText?: (text: string) => Promise<void> };
}

export async function shareBioProfile(params: {
  url: string;
  title: string;
  navigatorObj?: ShareNavigatorLike;
}): Promise<"shared" | "copied" | "cancelled" | "fallback"> {
  const nav = params.navigatorObj ?? (typeof navigator !== "undefined" ? navigator : undefined);
  if (typeof nav?.share === "function") {
    try {
      await nav.share({ title: params.title, url: params.url });
      return "shared";
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return "cancelled";
      }
    }
  }
  if (typeof nav?.clipboard?.writeText === "function") {
    try {
      await nav.clipboard.writeText(params.url);
      return "copied";
    } catch {
      return "fallback";
    }
  }
  return "fallback";
}

export interface ProfileActionBarProps {
  username?: string;
  displayName?: string;
  onOpenQr?: () => void;
  onOpenShare?: () => void;
}

export function ProfileActionBar({
  username,
  displayName,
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
      <button
        type="button"
        onClick={onOpenQr}
        className="w-9 h-9 rounded-full bg-surface-container-high/80 text-on-surface flex items-center justify-center hover:bg-surface-bright hover:text-primary transition-all shadow-sm active:scale-95 group cursor-pointer"
        title={t("bio.showQr")}
        aria-label={t("bio.showQr")}
      >
        <QrCode className="w-4 h-4 group-hover:rotate-6 transition-transform" />
      </button>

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

export interface ProfileStatsBarProps {
  linksCount?: number;
  socialsCount: number;
}

export function ProfileStatsBar({ linksCount, socialsCount }: ProfileStatsBarProps) {
  const { t, locale } = useTranslation();
  if (linksCount === undefined && socialsCount === 0) return null;

  const numLocale = locale === "ar" ? "ar-SA" : locale === "fr" ? "fr-FR" : "en-US";

  return (
    <div className="flex items-center justify-center gap-6 w-full bg-surface-container/60 rounded-xl p-2.5 mb-6 border border-outline-variant/25 text-center shadow-xs">
      {linksCount !== undefined && (
        <div className="flex flex-col items-center">
          <span className="text-sm font-bold text-primary">{linksCount.toLocaleString(numLocale)}</span>
          <span className="text-[10px] text-on-surface-variant">{t("bio.activeLinksCount")}</span>
        </div>
      )}
      {socialsCount > 0 && (
        <div className="flex flex-col items-center">
          <span className="text-sm font-bold text-tertiary">{socialsCount.toLocaleString(numLocale)}</span>
          <span className="text-[10px] text-on-surface-variant">{t("bio.socialPlatformsCount")}</span>
        </div>
      )}
    </div>
  );
}
