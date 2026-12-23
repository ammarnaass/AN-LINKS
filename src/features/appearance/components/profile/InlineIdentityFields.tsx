"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";

interface InlineIdentityFieldsProps {
  displayName: string;
  bio?: string | null;
  location?: string | null;
  onDisplayNameChange: (val: string) => void;
  onBioChange: (val: string) => void;
  onLocationChange: (val: string) => void;
}

export function InlineIdentityFields({
  displayName,
  bio,
  location,
  onDisplayNameChange,
  onBioChange,
  onLocationChange,
}: InlineIdentityFieldsProps) {
  const { t } = useTranslation();
  const safeBio = bio ?? "";
  const safeLocation = location ?? "";

  return (
    <div className="space-y-3">
      <label className="block space-y-1">
        <span className="text-[11px] font-bold text-on-surface-variant flex justify-between">
          <span>{t("appearance.inlineIdentity.displayNameLabel")}</span>
          <span className="font-mono text-[10px] opacity-75">{displayName.length}/80</span>
        </span>
        <input
          type="text"
          maxLength={80}
          value={displayName}
          onChange={(e) => onDisplayNameChange(e.target.value)}
          placeholder={t("appearance.inlineIdentity.displayNamePlaceholder")}
          className="w-full px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-xs text-on-surface focus:outline-none focus:border-primary"
        />
      </label>

      <label className="block space-y-1">
        <span className="text-[11px] font-bold text-on-surface-variant flex justify-between">
          <span>{t("appearance.inlineIdentity.bioLabel")}</span>
          <span className="font-mono text-[10px] opacity-75">{safeBio.length}/500</span>
        </span>
        <textarea
          rows={2}
          maxLength={500}
          value={safeBio}
          onChange={(e) => onBioChange(e.target.value)}
          placeholder={t("appearance.inlineIdentity.bioPlaceholder")}
          className="w-full px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-xs text-on-surface focus:outline-none focus:border-primary resize-y"
        />
      </label>

      <label className="block space-y-1">
        <span className="text-[11px] font-bold text-on-surface-variant flex justify-between">
          <span>{t("appearance.inlineIdentity.locationLabel")}</span>
          <span className="font-mono text-[10px] opacity-75">{safeLocation.length}/80</span>
        </span>
        <input
          type="text"
          maxLength={80}
          value={safeLocation}
          onChange={(e) => onLocationChange(e.target.value)}
          placeholder={t("appearance.inlineIdentity.locationPlaceholder")}
          className="w-full px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-xs text-on-surface focus:outline-none focus:border-primary"
        />
      </label>
    </div>
  );
}
