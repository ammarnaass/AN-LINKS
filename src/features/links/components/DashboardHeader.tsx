"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Check, Copy, ExternalLink } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { LanguageSwitcher } from "@/shared/ui";

interface DashboardHeaderProps {
  displayName: string;
  avatarUrl?: string | null;
  username: string;
  badgeEnabled?: boolean;
  isPageActive: boolean;
  onTogglePageActive: () => void;
}

export function DashboardHeader({
  displayName,
  avatarUrl,
  username,
  badgeEnabled = false,
  isPageActive,
  onTogglePageActive,
}: DashboardHeaderProps) {
  const [copied, setCopied] = useState(false);
  const [hostLabel, setHostLabel] = useState("");
  const { t, direction } = useTranslation();

  useEffect(() => {
    if (typeof window !== "undefined") {
      setHostLabel(window.location.host);
    }
  }, []);

  const handleCopyLink = () => {
    if (typeof window !== "undefined" && username && navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(`${window.location.origin}/${username}`)
        .then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        })
        .catch(() => {});
    }
  };

  return (
    <div
      dir={direction}
      className="relative rounded-2xl bg-surface-container-low p-5 shadow-md border border-outline-variant/30"
    >
      <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="relative shrink-0">
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={avatarUrl}
                alt={displayName}
                className="w-14 h-14 rounded-full object-cover shadow-md ring-2 ring-primary/40"
              />
            ) : (
              <div className="w-14 h-14 rounded-full bg-primary/15 text-primary ring-2 ring-primary/40 flex items-center justify-center text-xl font-black">
                {(displayName || username || "A").charAt(0).toUpperCase()}
              </div>
            )}
            {badgeEnabled && (
              <span
                title={t("dashboard.verified")}
                className="absolute bottom-0 end-0 w-4 h-4 bg-primary rounded-full flex items-center justify-center text-on-primary"
              >
                <span className="material-symbols-outlined text-[10px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                  check
                </span>
              </span>
            )}
          </div>

          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg font-bold text-on-surface truncate">
                {t("dashboard.welcome", { name: displayName })}
              </h2>
              {badgeEnabled && (
                <span className="px-2 py-0.5 rounded-full bg-primary/15 text-primary text-[11px] font-semibold">
                  {t("dashboard.verified")}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <span className="font-mono text-on-surface-variant text-xs" dir="ltr">
                {hostLabel ? `${hostLabel}/${username}` : `@${username}`}
              </span>
              <button
                type="button"
                onClick={handleCopyLink}
                className="flex items-center gap-1 text-primary hover:text-primary-fixed transition-colors text-xs cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-primary" />
                    <span>{t("common.copied")}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>{t("common.copy")}</span>
                  </>
                )}
              </button>
              {username && (
                <Link
                  href={`/${encodeURIComponent(username)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-on-surface-variant hover:text-primary transition"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>{t("dashboard.openPage")}</span>
                </Link>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between md:justify-end gap-3 pt-2 md:pt-0 border-t md:border-0 border-outline-variant/30">
          <LanguageSwitcher variant="dropdown" />
          <div className="flex items-center gap-3">
            <div className="flex flex-col text-start">
              <span className="text-xs font-semibold text-on-surface">{t("dashboard.pageStatus")}</span>
              <span className={`text-[11px] font-medium ${isPageActive ? "text-primary" : "text-on-surface-variant"}`}>
                {isPageActive ? t("dashboard.pageActive") : t("dashboard.pagePaused")}
              </span>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={isPageActive}
                onChange={onTogglePageActive}
                aria-label={t("dashboard.togglePageStatus")}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-surface-container-highest peer-focus:outline-none rounded-full peer rtl:peer-checked:after:-translate-x-full ltr:peer-checked:after:translate-x-full peer-checked:after:border-surface-container-lowest after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-on-primary after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-container shadow-inner" />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
