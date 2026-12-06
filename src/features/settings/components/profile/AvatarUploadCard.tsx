"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { Check, Copy } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { AvatarUploadField } from "@/features/appearance/components/AvatarUploadField";

interface AvatarUploadCardProps {
  displayName: string;
  username: string;
  avatarUrl: string | null;
  onAvatarChange?: (url: string | null) => void;
}

export function AvatarUploadCard({
  displayName,
  username,
  avatarUrl,
  onAvatarChange,
}: AvatarUploadCardProps) {
  const { t } = useTranslation();
  const [copiedLink, setCopiedLink] = useState(false);
  const [hostLabel, setHostLabel] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setHostLabel(window.location.host);
    }
  }, []);

  const copyPublicUrl = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(`${window.location.origin}/${username}`).catch(() => {});
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const defaultAvatar =
    "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80";

  return (
    <div className="bg-surface-container-low rounded-2xl p-6 space-y-5 flex flex-col justify-between shadow-xl border border-outline-variant/30">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-xs text-on-surface-variant uppercase tracking-wider font-semibold">
            {t("settings.personalIdentityBadge")}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-primary/20 text-primary text-xs flex items-center gap-1 font-semibold">
            <Check className="w-3.5 h-3.5" />
            <span>{t("settings.verifiedAccount")}</span>
          </span>
        </div>

        {onAvatarChange ? (
          <AvatarUploadField
            avatarUrl={avatarUrl}
            displayName={displayName}
            onAvatarChange={onAvatarChange}
          />
        ) : (
          <div className="flex flex-col items-center text-center space-y-2 pt-2">
            <div className="relative group cursor-pointer">
              <Image
                unoptimized
                width={112}
                height={112}
                src={avatarUrl || defaultAvatar}
                alt={displayName || t("settings.userFallback")}
                className="w-28 h-28 rounded-full object-cover shadow-2xl ring-2 ring-primary/40 group-hover:scale-105 transition"
              />
            </div>
          </div>
        )}

        <div className="text-center">
          <h2 className="text-lg font-bold text-on-surface">{displayName || t("settings.creatorFallback")}</h2>
          <p className="text-xs text-on-surface-variant font-mono" dir="ltr">
            @{username || "username"}
          </p>
        </div>

        <div className="p-3 rounded-xl bg-surface-container space-y-1 border border-outline-variant/20">
          <span className="text-[11px] text-on-surface-variant">{t("settings.directBioUrl")}</span>
          <div
            className="flex items-center justify-between gap-2 bg-surface-container-lowest px-3 py-2 rounded-lg font-mono text-xs text-primary"
            dir="ltr"
          >
            <span className="truncate">
              {hostLabel ? `${hostLabel}/${username || "..."}` : `/${username || "..."}`}
            </span>
            <button
              type="button"
              onClick={copyPublicUrl}
              className="p-1 hover:text-on-surface transition"
              title={t("settings.copyLink")}
              aria-label={t("settings.copyLink")}
            >
              {copiedLink ? (
                <Check className="w-3.5 h-3.5 text-primary" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
